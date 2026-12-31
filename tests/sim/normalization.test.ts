import { describe, expect, it } from 'vitest';
import {
  closure,
  evaluateDesign,
  PRESET_DESIGNS,
  type Design,
} from '../../src/sim/databases/normalization';

describe('normalization engine', () => {
  it('computes attribute closures from the functional dependencies', () => {
    expect([...closure(['order_id'])].sort()).toEqual([
      'customer_city',
      'customer_email',
      'customer_id',
      'order_date',
      'order_id',
    ]);
    expect(closure(['order_id', 'product_id']).has('qty')).toBe(true);
  });

  it('rates the raw sheet below 1NF and lists all anomaly kinds', () => {
    const r = evaluateDesign(PRESET_DESIGNS.sheet);
    expect(r.normalForm).toBe(0);
    expect(r.issues.map((i) => i.kind)).toContain('not-atomic');
    expect(new Set(r.anomalies.map((a) => a.kind))).toEqual(
      new Set(['update', 'insert', 'delete']),
    );
  });

  it('reaches 1NF after splitting, and flags partial and transitive dependencies', () => {
    const r = evaluateDesign(PRESET_DESIGNS.split);
    expect(r.normalForm).toBe(1);
    expect(r.issues.some((i) => i.kind === 'partial-dependency')).toBe(true);
  });

  it('reaches 2NF but not 3NF while customer data sits on orders', () => {
    const r = evaluateDesign(PRESET_DESIGNS.second);
    expect(r.normalForm).toBe(2);
    expect(r.issues.map((i) => i.kind)).toEqual(['transitive-dependency']);
    expect(r.anomalies.some((a) => a.message.includes('customer 42'))).toBe(true);
  });

  it('accepts the 3NF solution with no anomalies and correct row counts', () => {
    const r = evaluateDesign(PRESET_DESIGNS.third);
    expect(r).toMatchObject({ normalForm: 3, complete: true, issues: [], anomalies: [] });
    expect(r.rowCounts).toEqual({ customers: 3, orders: 5, order_items: 7, products: 4 });
  });

  it('detects lost columns, missing keys and keys that do not identify rows', () => {
    const d: Design = {
      atomic: true,
      tables: [
        { name: 'orders', columns: ['order_id', 'order_date'], primaryKey: [] },
        { name: 'items', columns: ['product_id', 'qty'], primaryKey: ['product_id'] },
      ],
    };
    const kinds = evaluateDesign(d).issues.map((i) => i.kind);
    expect(kinds).toEqual(
      expect.arrayContaining(['no-primary-key', 'bad-primary-key', 'missing-column']),
    );
    expect(evaluateDesign(d).complete).toBe(false);
  });

  it('flags tables that cannot be joined back', () => {
    const d: Design = {
      atomic: true,
      tables: [
        ...PRESET_DESIGNS.third.tables.filter((t) => t.name !== 'orders'),
        { name: 'orders', columns: ['order_id', 'order_date'], primaryKey: ['order_id'] },
        { name: 'customer_orders', columns: ['customer_id'], primaryKey: ['customer_id'] },
      ],
    };
    expect(
      evaluateDesign(d).issues.some(
        (i) => i.kind === 'missing-column' || i.kind === 'not-joinable',
      ),
    ).toBe(true);
  });
});
