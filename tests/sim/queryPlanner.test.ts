import { describe, expect, it } from 'vitest';
import {
  analyzeQuery,
  heapPages,
  matchIndex,
  type QueryPlanInput,
} from '../../src/sim/databases/queryPlanner';

const base: QueryPlanInput = {
  rows: 1_000_000,
  rowWidth: 100,
  filters: [],
  select: 'all',
  orderBy: null,
  limit: null,
  indexes: [],
  randomPageCost: 4,
  allVisibleFraction: 0.9,
  correlation: { id: 1, created_at: 0.98 },
};
const q = (o: Partial<QueryPlanInput>) => analyzeQuery({ ...base, ...o });
const statusIdx = [{ name: 'idx_orders_status', columns: ['status' as const] }];
const custIdx = [{ name: 'idx_orders_customer', columns: ['customer_id' as const] }];
const custCreated = [
  { name: 'idx_orders_customer_created', columns: ['customer_id' as const, 'created_at' as const] },
];

describe('queryPlanner', () => {
  it('computes heap pages from rows and width', () => {
    expect(heapPages(1_000_000, 100)).toBe(15_625);
    expect(heapPages(1, 100)).toBe(1);
  });

  it('picks Seq Scan when a filter keeps 40% of rows', () => {
    const r = q({
      filters: [{ column: 'status', op: 'eq', selectivity: 0.4 }],
      indexes: statusIdx,
    });
    expect(r.chosen.access).toBe('seq');
    expect(r.alternatives.some((a) => a.access === 'bitmap')).toBe(true);
    expect(r.reason).toMatch(/Seq Scan wins/);
  });

  it('uses an index at 0.1% selectivity and a plain Index Scan for a handful of rows', () => {
    const mid = q({
      filters: [{ column: 'customer_id', op: 'eq', selectivity: 0.001 }],
      indexes: custIdx,
    });
    expect(mid.chosen.access).not.toBe('seq');
    const tiny = q({
      filters: [{ column: 'customer_id', op: 'eq', selectivity: 0.00001 }],
      indexes: custIdx,
    });
    expect(tiny.chosen.access).toBe('index');
  });

  it('applies the leftmost-prefix rule', () => {
    const m = matchIndex(
      { ...base, filters: [{ column: 'created_at', op: 'range', selectivity: 0.01 }] },
      custCreated[0]!,
    );
    expect(m.cond).toHaveLength(0);
    const r = q({
      filters: [{ column: 'created_at', op: 'range', selectivity: 0.01 }],
      indexes: custCreated,
    });
    expect(r.chosen.access).toBe('seq');
    expect(r.alternatives).toHaveLength(1);
    expect(r.warnings.join(' ')).toMatch(/leading column is customer_id/);
  });

  it('chains equality columns and stops after a range column', () => {
    const m = matchIndex(
      {
        ...base,
        filters: [
          { column: 'customer_id', op: 'eq', selectivity: 0.001 },
          { column: 'created_at', op: 'range', selectivity: 0.1 },
          { column: 'status', op: 'eq', selectivity: 0.5 },
        ],
      },
      { name: 'x', columns: ['customer_id', 'created_at', 'status'] },
    );
    expect(m.cond.map((f) => f.column)).toEqual(['customer_id', 'created_at']);
    expect(m.remaining.map((f) => f.column)).toEqual(['status']);
  });

  it('avoids a Sort and stops early when the index matches ORDER BY ... LIMIT', () => {
    const r = q({
      filters: [{ column: 'customer_id', op: 'eq', selectivity: 0.0001 }],
      orderBy: { column: 'created_at', direction: 'desc' },
      limit: 20,
      indexes: custCreated,
    });
    expect(r.chosen.access).toBe('index');
    expect(r.chosen.needsSort).toBe(false);
    expect(r.chosen.root.type).toBe('Limit');
    expect(r.chosen.root.children[0]?.type).toBe('Index Scan Backward');
    expect(r.explain).not.toMatch(/Sort/);
    expect(r.sql).toBe(
      'SELECT * FROM orders WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 20;',
    );
  });

  it('falls back to Seq Scan + Sort when the composite index has the wrong column order', () => {
    const r = q({
      filters: [{ column: 'customer_id', op: 'eq', selectivity: 0.0001 }],
      orderBy: { column: 'created_at', direction: 'desc' },
      limit: 20,
      indexes: [{ name: 'idx_orders_created_customer', columns: ['created_at', 'customer_id'] }],
    });
    expect(r.chosen.access).toBe('seq');
    expect(r.chosen.needsSort).toBe(true);
    expect(r.explain).toMatch(/Sort Key: created_at DESC/);
  });

  it('uses an Index Only Scan when the index covers the query and pages are all-visible', () => {
    const covering = {
      select: ['customer_id', 'created_at'] as const,
      filters: [{ column: 'customer_id' as const, op: 'eq' as const, selectivity: 0.01 }],
      indexes: custCreated,
    };
    const r = q({ ...covering, select: [...covering.select], allVisibleFraction: 0.95 });
    expect(r.chosen.access).toBe('index-only');
    expect(r.explain).toMatch(/Heap Fetches/);
    const stale = q({ ...covering, select: [...covering.select], allVisibleFraction: 0 });
    expect(stale.chosen.access).not.toBe('index-only');
  });

  it('never offers an Index Only Scan for SELECT *', () => {
    const r = q({
      filters: [{ column: 'customer_id', op: 'eq', selectivity: 0.01 }],
      indexes: custCreated,
    });
    expect(r.alternatives.some((a) => a.access === 'index-only')).toBe(false);
  });

  it('moves the crossover on SSDs: 40% stays Seq on HDD but switches to Bitmap on SSD', () => {
    const input = {
      filters: [{ column: 'status' as const, op: 'eq' as const, selectivity: 0.4 }],
      indexes: statusIdx,
    };
    expect(q({ ...input, randomPageCost: 4 }).chosen.access).toBe('seq');
    expect(q({ ...input, randomPageCost: 1.1 }).chosen.access).toBe('bitmap');
  });

  it('makes index scans cheap on a well-correlated column', () => {
    const r = q({
      filters: [{ column: 'created_at', op: 'range', selectivity: 0.02 }],
      indexes: [{ name: 'idx_orders_created', columns: ['created_at'] }],
    });
    expect(r.chosen.access).toBe('index');
    const uncorrelated = q({
      filters: [{ column: 'created_at', op: 'range', selectivity: 0.02 }],
      indexes: [{ name: 'idx_orders_created', columns: ['created_at'] }],
      correlation: {},
    });
    expect(uncorrelated.chosen.access).not.toBe('index');
  });

  it('flags duplicate indexes', () => {
    const r = q({
      filters: [{ column: 'status', op: 'eq', selectivity: 0.01 }],
      indexes: [...statusIdx, { name: 'idx_status_dup', columns: ['status'] }],
    });
    expect(r.warnings.some((w) => w.includes('duplicates'))).toBe(true);
  });

  it('is deterministic and clamps bad inputs', () => {
    const input = {
      filters: [{ column: 'status' as const, op: 'eq' as const, selectivity: 5 }],
      randomPageCost: -1,
      allVisibleFraction: 9,
    };
    expect(q(input)).toEqual(q(input));
    expect(q(input).stats.selectivity).toBe(1);
  });

  it('formats EXPLAIN output like PostgreSQL', () => {
    const r = q({ filters: [{ column: 'status', op: 'eq', selectivity: 0.4 }] });
    expect(r.explain.split('\n')[0]).toMatch(
      /^Seq Scan on orders {2}\(cost=0\.00\.\.\d+\.\d{2} rows=\d+ width=100\)$/,
    );
    expect(r.explain).toMatch(/\n {2}Filter: \(status = 'shipped'\)/);
  });
});
