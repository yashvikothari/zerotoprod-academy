import { z } from 'zod';
import { ORDER_COLUMNS, type QueryPlanInput } from '../../sim/databases/queryPlanner';

const column = z.enum(ORDER_COLUMNS);

export const queryPlanStateSchema = z.object({
  rows: z.number().int().min(1000).max(100_000_000),
  filters: z
    .array(z.object({ column, op: z.enum(['eq', 'range']), selectivity: z.number().gt(0).max(1) }))
    .max(4),
  select: z.union([z.literal('all'), z.array(column).min(1)]),
  orderBy: z.object({ column, direction: z.enum(['asc', 'desc']) }).nullable(),
  limit: z.number().int().min(1).max(10_000).nullable(),
  indexes: z.array(z.string()).max(8),
  storage: z.enum(['hdd', 'ssd']),
  allVisibleFraction: z.number().min(0).max(1),
});

export type QueryPlanState = z.infer<typeof queryPlanStateSchema>;

/** Index catalogue the learner can toggle. */
export const INDEX_CATALOGUE: {
  name: string;
  columns: QueryPlanInput['indexes'][number]['columns'];
}[] = [
  { name: 'idx_orders_customer', columns: ['customer_id'] },
  { name: 'idx_orders_status', columns: ['status'] },
  { name: 'idx_orders_created', columns: ['created_at'] },
  { name: 'idx_orders_customer_created', columns: ['customer_id', 'created_at'] },
  { name: 'idx_orders_created_customer', columns: ['created_at', 'customer_id'] },
  { name: 'idx_orders_status_created', columns: ['status', 'created_at'] },
];

export const ROW_WIDTH = 100;
export const CORRELATION = {
  id: 1,
  created_at: 0.98,
  customer_id: 0,
  status: 0.05,
  total_cents: 0,
} as const;

export interface Preset {
  id: string;
  label: string;
  description: string;
  state: QueryPlanState;
}

export const PRESETS: Preset[] = [
  {
    id: 'order-history',
    label: 'Order history page',
    description: '20 newest orders of one customer (about 100 orders each).',
    state: {
      rows: 1_000_000,
      filters: [{ column: 'customer_id', op: 'eq', selectivity: 0.0001 }],
      select: 'all',
      orderBy: { column: 'created_at', direction: 'desc' },
      limit: 20,
      indexes: ['idx_orders_customer_created'],
      storage: 'hdd',
      allVisibleFraction: 0.9,
    },
  },
  {
    id: 'admin-status',
    label: 'Admin status filter',
    description: "All orders with status = 'shipped'. Change how common that status is.",
    state: {
      rows: 1_000_000,
      filters: [{ column: 'status', op: 'eq', selectivity: 0.01 }],
      select: 'all',
      orderBy: null,
      limit: null,
      indexes: ['idx_orders_status'],
      storage: 'hdd',
      allVisibleFraction: 0.9,
    },
  },
  {
    id: 'weekly-report',
    label: 'Weekly report',
    description:
      'Orders from the last 7 days (about 2% of the table). created_at is stored nearly in order.',
    state: {
      rows: 1_000_000,
      filters: [{ column: 'created_at', op: 'range', selectivity: 0.02 }],
      select: 'all',
      orderBy: null,
      limit: null,
      indexes: ['idx_orders_created'],
      storage: 'hdd',
      allVisibleFraction: 0.9,
    },
  },
  {
    id: 'covering',
    label: 'Covering index',
    description: 'Only customer_id and created_at are selected, and both are in the index.',
    state: {
      rows: 1_000_000,
      filters: [{ column: 'customer_id', op: 'eq', selectivity: 0.01 }],
      select: ['customer_id', 'created_at'],
      orderBy: null,
      limit: null,
      indexes: ['idx_orders_customer_created'],
      storage: 'hdd',
      allVisibleFraction: 0.95,
    },
  },
];

export const DEFAULT_QUERY_PLAN_STATE: QueryPlanState = (PRESETS[0] as Preset).state;

export function toPlannerInput(s: QueryPlanState): QueryPlanInput {
  return {
    rows: s.rows,
    rowWidth: ROW_WIDTH,
    filters: s.filters,
    select: s.select,
    orderBy: s.orderBy,
    limit: s.limit,
    indexes: INDEX_CATALOGUE.filter((i) => s.indexes.includes(i.name)),
    randomPageCost: s.storage === 'ssd' ? 1.1 : 4,
    allVisibleFraction: s.allVisibleFraction,
    correlation: CORRELATION,
  };
}
