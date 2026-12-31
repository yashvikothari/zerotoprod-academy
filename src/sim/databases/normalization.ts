/**
 * Normalization Lab engine. The learner splits ShopStack's denormalized orders sheet into tables
 * and picks primary keys; this module checks 1NF, 2NF and 3NF against a fixed set of functional
 * dependencies and lists concrete update, insert and delete anomalies.
 */

export const ATTRIBUTES = [
  'order_id',
  'order_date',
  'customer_id',
  'customer_email',
  'customer_city',
  'product_id',
  'product_name',
  'unit_price',
  'qty',
] as const;
export type Attr = (typeof ATTRIBUTES)[number];

export interface FD {
  from: Attr[];
  to: Attr[];
}

/** The business rules of the sample data. */
export const FDS: FD[] = [
  { from: ['order_id'], to: ['order_date', 'customer_id'] },
  { from: ['customer_id'], to: ['customer_email', 'customer_city'] },
  { from: ['product_id'], to: ['product_name', 'unit_price'] },
  { from: ['order_id', 'product_id'], to: ['qty'] },
];

export interface TableDesign {
  name: string;
  columns: Attr[];
  primaryKey: Attr[];
}

export interface Design {
  /** False while the sheet still stores all items of an order in one `items` text cell. */
  atomic: boolean;
  tables: TableDesign[];
}

export interface SheetRow {
  order_id: number;
  order_date: string;
  customer_id: number;
  customer_email: string;
  customer_city: string;
  product_id: string;
  product_name: string;
  unit_price: number;
  qty: number;
}

/** Sample data: one row per order line (after splitting the items cell). */
export const SAMPLE_ROWS: SheetRow[] = [
  [1001, '2026-03-01', 42, 'ana@shopstack.example', 'Lisbon', 'SKU-101', 'Trail Mug', 12, 2],
  [1001, '2026-03-01', 42, 'ana@shopstack.example', 'Lisbon', 'SKU-204', 'Desk Lamp', 39, 1],
  [1002, '2026-03-02', 42, 'ana@shopstack.example', 'Lisbon', 'SKU-101', 'Trail Mug', 12, 1],
  [1003, '2026-03-02', 77, 'raj@shopstack.example', 'Pune', 'SKU-305', 'Wool Socks', 9, 3],
  [1003, '2026-03-02', 77, 'raj@shopstack.example', 'Pune', 'SKU-101', 'Trail Mug', 12, 1],
  [1004, '2026-03-03', 42, 'ana@shopstack.example', 'Lisbon', 'SKU-410', 'Notebook', 5, 4],
  [1005, '2026-03-04', 93, 'li@shopstack.example', 'Osaka', 'SKU-204', 'Desk Lamp', 39, 1],
].map(
  ([
    order_id,
    order_date,
    customer_id,
    customer_email,
    customer_city,
    product_id,
    product_name,
    unit_price,
    qty,
  ]) => ({
    order_id: order_id as number,
    order_date: order_date as string,
    customer_id: customer_id as number,
    customer_email: customer_email as string,
    customer_city: customer_city as string,
    product_id: product_id as string,
    product_name: product_name as string,
    unit_price: unit_price as number,
    qty: qty as number,
  }),
);

export function closure(attrs: Attr[]): Set<Attr> {
  const out = new Set<Attr>(attrs);
  let changed = true;
  while (changed) {
    changed = false;
    for (const fd of FDS) {
      if (fd.from.every((a) => out.has(a))) {
        for (const t of fd.to) {
          if (!out.has(t)) {
            out.add(t);
            changed = true;
          }
        }
      }
    }
  }
  return out;
}

function subsets<T>(items: T[]): T[][] {
  const out: T[][] = [];
  for (let mask = 1; mask < (1 << items.length) - 1; mask++) {
    out.push(items.filter((_, i) => mask & (1 << i)));
  }
  return out;
}

export type IssueKind =
  | 'not-atomic'
  | 'no-primary-key'
  | 'bad-primary-key'
  | 'missing-column'
  | 'not-joinable'
  | 'partial-dependency'
  | 'transitive-dependency';

export interface Issue {
  kind: IssueKind;
  table?: string;
  message: string;
}

export interface Anomaly {
  kind: 'update' | 'insert' | 'delete';
  message: string;
}

export interface NormalizationResult {
  /** Highest normal form every table satisfies: 0 (none), 1, 2 or 3. */
  normalForm: 0 | 1 | 2 | 3;
  issues: Issue[];
  anomalies: Anomaly[];
  /** Row count per table when the sample data is loaded into the design. */
  rowCounts: Record<string, number>;
  complete: boolean;
}

function countDistinct(columns: Attr[]): number {
  const seen = new Set(SAMPLE_ROWS.map((r) => columns.map((c) => String(r[c])).join('|')));
  return seen.size;
}

function holderOf(design: Design, attr: Attr): TableDesign[] {
  return design.tables.filter((t) => t.columns.includes(attr));
}

export function evaluateDesign(design: Design): NormalizationResult {
  const issues: Issue[] = [];
  const anomalies: Anomaly[] = [];
  const rowCounts: Record<string, number> = {};

  if (!design.atomic) {
    issues.push({
      kind: 'not-atomic',
      message:
        'The items column holds a list such as "SKU-101 x2, SKU-204 x1". A cell must hold one value, so split it into one row per order line.',
    });
  }

  let nf2 = true;
  let nf3 = true;
  let keysOk = true;

  for (const t of design.tables) {
    rowCounts[t.name] = t.columns.length ? countDistinct(t.columns) : 0;
    if (t.columns.length === 0 || !design.atomic) continue;
    if (t.primaryKey.length === 0) {
      keysOk = false;
      issues.push({
        kind: 'no-primary-key',
        table: t.name,
        message: `${t.name} has no primary key, so its rows cannot be told apart.`,
      });
      continue;
    }
    const keyClosure = closure(t.primaryKey);
    const unidentified = t.columns.filter((c) => !keyClosure.has(c));
    if (unidentified.length > 0) {
      keysOk = false;
      issues.push({
        kind: 'bad-primary-key',
        table: t.name,
        message: `The key (${t.primaryKey.join(', ')}) of ${t.name} does not determine ${unidentified.join(', ')}, so two rows could share a key.`,
      });
      continue;
    }
    const nonKey = t.columns.filter((c) => !t.primaryKey.includes(c));
    // 2NF: no non-key column depends on part of a composite key.
    if (t.primaryKey.length > 1) {
      for (const part of subsets(t.primaryKey)) {
        const c = closure(part);
        const partial = nonKey.filter((a) => c.has(a));
        if (partial.length > 0) {
          nf2 = false;
          issues.push({
            kind: 'partial-dependency',
            table: t.name,
            message: `In ${t.name}, ${partial.join(', ')} depend${partial.length === 1 ? 's' : ''} only on ${part.join(', ')}, which is part of the key (${t.primaryKey.join(', ')}). Move ${partial.length === 1 ? 'it' : 'them'} to a table keyed by ${part.join(', ')}.`,
          });
        }
      }
    }
    // 3NF: no non-key column depends on another non-key column.
    for (const b of nonKey) {
      const c = closure([b]);
      const transitive = nonKey.filter((a) => a !== b && c.has(a));
      if (transitive.length > 0) {
        nf3 = false;
        issues.push({
          kind: 'transitive-dependency',
          table: t.name,
          message: `In ${t.name}, ${transitive.join(', ')} depend${transitive.length === 1 ? 's' : ''} on ${b}, which is not the key. Move ${transitive.length === 1 ? 'it' : 'them'} to a table keyed by ${b}.`,
        });
      }
    }
  }

  const placed = new Set(design.tables.flatMap((t) => t.columns));
  const missing = ATTRIBUTES.filter((a) => !placed.has(a));
  if (missing.length > 0) {
    issues.push({
      kind: 'missing-column',
      message: `These columns are not in any table, so their data is lost: ${missing.join(', ')}.`,
    });
  }

  const used = design.tables.filter((t) => t.columns.length > 0);
  if (used.length > 1 && !isJoinable(used)) {
    issues.push({
      kind: 'not-joinable',
      message:
        'Some tables share no key column with the rest, so you cannot join them back into the original orders. Keep the key of one table as a foreign key in the other.',
    });
  }

  // Concrete anomalies, counted from the sample data.
  const emailHolders = holderOf(design, 'customer_email').filter(
    (t) => !closureKeyIs(t, ['customer_id']),
  );
  if (emailHolders.length > 0 || !design.atomic) {
    const ana = SAMPLE_ROWS.filter((r) => r.customer_id === 42);
    const n = design.atomic ? ana.length : new Set(ana.map((r) => r.order_id)).size;
    anomalies.push({
      kind: 'update',
      message: `Update anomaly: changing customer 42's email means editing ${n} rows. Miss one and the database disagrees with itself.`,
    });
  }
  const priceHolders = holderOf(design, 'unit_price').filter(
    (t) => !closureKeyIs(t, ['product_id']),
  );
  if (priceHolders.length > 0 || !design.atomic) {
    const n = SAMPLE_ROWS.filter((r) => r.product_id === 'SKU-101').length;
    anomalies.push({
      kind: 'update',
      message: `Update anomaly: a price change for SKU-101 must touch ${n} order lines, and old orders would silently change price.`,
    });
  }
  const productHolders = holderOf(design, 'product_name');
  if (
    !design.atomic ||
    (productHolders.length > 0 && productHolders.every((t) => t.primaryKey.includes('order_id')))
  ) {
    anomalies.push({
      kind: 'insert',
      message:
        'Insert anomaly: a new product (say SKU-512) cannot be stored until someone orders it, because every row needs an order_id.',
    });
  }
  const customerHolders = holderOf(design, 'customer_city');
  if (
    !design.atomic ||
    (customerHolders.length > 0 && customerHolders.every((t) => !closureKeyIs(t, ['customer_id'])))
  ) {
    anomalies.push({
      kind: 'delete',
      message:
        'Delete anomaly: deleting order 1005 also deletes the only record of customer 93 (li@shopstack.example, Osaka).',
    });
  }

  const nf1 = design.atomic && keysOk && used.length > 0;
  const normalForm: 0 | 1 | 2 | 3 = !nf1 ? 0 : !nf2 ? 1 : !nf3 ? 2 : 3;
  const complete =
    normalForm === 3 && missing.length === 0 && !issues.some((i) => i.kind === 'not-joinable');
  return { normalForm, issues, anomalies: dedupe(anomalies), rowCounts, complete };
}

function closureKeyIs(t: TableDesign, key: Attr[]): boolean {
  return t.primaryKey.length === key.length && key.every((k) => t.primaryKey.includes(k));
}

function dedupe(a: Anomaly[]): Anomaly[] {
  const seen = new Set<string>();
  return a.filter((x) => {
    if (seen.has(x.message)) return false;
    seen.add(x.message);
    return true;
  });
}

/** Tables are joinable when they form one connected graph through shared columns that are a key of one side. */
function isJoinable(tables: TableDesign[]): boolean {
  const n = tables.length;
  const adj: number[][] = tables.map(() => []);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = tables[i] as TableDesign;
      const b = tables[j] as TableDesign;
      const shared = a.columns.filter((c) => b.columns.includes(c));
      if (shared.length === 0) continue;
      const keyOfA = a.primaryKey.length > 0 && a.primaryKey.every((k) => shared.includes(k));
      const keyOfB = b.primaryKey.length > 0 && b.primaryKey.every((k) => shared.includes(k));
      const sharedIsKeyPart = shared.some(
        (c) => a.primaryKey.includes(c) || b.primaryKey.includes(c),
      );
      if (keyOfA || keyOfB || sharedIsKeyPart) {
        adj[i]?.push(j);
        adj[j]?.push(i);
      }
    }
  }
  const seen = new Set<number>([0]);
  const stack = [0];
  while (stack.length) {
    const i = stack.pop() as number;
    for (const j of adj[i] ?? []) {
      if (!seen.has(j)) {
        seen.add(j);
        stack.push(j);
      }
    }
  }
  return seen.size === n;
}

export const PRESET_DESIGNS: Record<'sheet' | 'split' | 'second' | 'third', Design> = {
  sheet: {
    atomic: false,
    tables: [{ name: 'orders_sheet', columns: [...ATTRIBUTES], primaryKey: ['order_id'] }],
  },
  split: {
    atomic: true,
    tables: [
      { name: 'orders_sheet', columns: [...ATTRIBUTES], primaryKey: ['order_id', 'product_id'] },
    ],
  },
  second: {
    atomic: true,
    tables: [
      {
        name: 'orders',
        columns: ['order_id', 'order_date', 'customer_id', 'customer_email', 'customer_city'],
        primaryKey: ['order_id'],
      },
      {
        name: 'order_items',
        columns: ['order_id', 'product_id', 'qty'],
        primaryKey: ['order_id', 'product_id'],
      },
      {
        name: 'products',
        columns: ['product_id', 'product_name', 'unit_price'],
        primaryKey: ['product_id'],
      },
    ],
  },
  third: {
    atomic: true,
    tables: [
      {
        name: 'customers',
        columns: ['customer_id', 'customer_email', 'customer_city'],
        primaryKey: ['customer_id'],
      },
      {
        name: 'orders',
        columns: ['order_id', 'order_date', 'customer_id'],
        primaryKey: ['order_id'],
      },
      {
        name: 'order_items',
        columns: ['order_id', 'product_id', 'qty'],
        primaryKey: ['order_id', 'product_id'],
      },
      {
        name: 'products',
        columns: ['product_id', 'product_name', 'unit_price'],
        primaryKey: ['product_id'],
      },
    ],
  },
};
