/**
 * Simplified PostgreSQL-style query planner for the ShopStack `orders` table.
 *
 * It enumerates candidate plans (Seq Scan, Index Scan, Index Only Scan, Bitmap Heap Scan,
 * plus Sort and Limit on top), estimates each cost with a model based on PostgreSQL's default
 * cost constants, and picks the cheapest. It is a teaching model, not the real planner:
 * it assumes no caching, independent filter columns, and B-tree indexes only.
 */

export const ORDER_COLUMNS = ['id', 'customer_id', 'status', 'created_at', 'total_cents'] as const;
export type Column = (typeof ORDER_COLUMNS)[number];

export const COLUMN_WIDTH: Record<Column, number> = {
  id: 8,
  customer_id: 8,
  status: 12,
  created_at: 8,
  total_cents: 8,
};

export interface Filter {
  column: Column;
  op: 'eq' | 'range';
  /** Fraction of rows this filter keeps, 0 < s <= 1. */
  selectivity: number;
}

export interface IndexDef {
  name: string;
  columns: Column[];
}

export interface QueryPlanInput {
  rows: number;
  /** Average row width in bytes for SELECT *. */
  rowWidth: number;
  filters: Filter[];
  select: 'all' | Column[];
  orderBy: { column: Column; direction: 'asc' | 'desc' } | null;
  limit: number | null;
  indexes: IndexDef[];
  randomPageCost: number;
  /** Fraction of heap pages marked all-visible in the visibility map (0..1). */
  allVisibleFraction: number;
  /** Physical-order correlation per column (-1..1). Missing columns default to 0. */
  correlation: Partial<Record<Column, number>>;
}

export type PlanNodeType =
  | 'Seq Scan'
  | 'Index Scan'
  | 'Index Scan Backward'
  | 'Index Only Scan'
  | 'Index Only Scan Backward'
  | 'Bitmap Heap Scan'
  | 'Bitmap Index Scan'
  | 'Sort'
  | 'Limit';

export interface PlanNode {
  type: PlanNodeType;
  target?: string;
  startupCost: number;
  totalCost: number;
  rows: number;
  width: number;
  details: string[];
  children: PlanNode[];
}

export type AccessMethod = 'seq' | 'index' | 'index-only' | 'bitmap';

export interface PlanAlternative {
  id: string;
  access: AccessMethod;
  indexName?: string;
  /** True when the index is searched with an Index Cond (not just walked for ordering). */
  indexCond: boolean;
  needsSort: boolean;
  root: PlanNode;
  totalCost: number;
  summary: string;
}

export interface QueryPlanResult {
  sql: string;
  chosen: PlanAlternative;
  alternatives: PlanAlternative[];
  explain: string;
  reason: string;
  warnings: string[];
  stats: { pages: number; matchingRows: number; selectivity: number };
}

/* PostgreSQL default cost constants. */
export const SEQ_PAGE_COST = 1.0;
export const CPU_TUPLE_COST = 0.01;
export const CPU_INDEX_TUPLE_COST = 0.005;
export const CPU_OPERATOR_COST = 0.0025;
const PAGE_SIZE = 8192;
const TUPLE_OVERHEAD = 28;
const INDEX_ENTRY_OVERHEAD = 16;
/** Illustrative fixed cost for building and walking a bitmap. */
const BITMAP_SETUP_COST = 2.0;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function heapPages(rows: number, rowWidth: number): number {
  return Math.max(1, Math.ceil((rows * (rowWidth + TUPLE_OVERHEAD)) / PAGE_SIZE));
}

function indexLeafPages(rows: number, columns: number): number {
  return Math.max(1, Math.ceil((rows * (8 * columns + INDEX_ENTRY_OVERHEAD)) / PAGE_SIZE));
}

function product(values: number[]): number {
  return values.reduce((a, b) => a * b, 1);
}

export function filterSql(f: Filter): string {
  switch (f.column) {
    case 'id':
      return f.op === 'eq' ? 'id = $1' : 'id > $1';
    case 'customer_id':
      return f.op === 'eq' ? 'customer_id = $1' : 'customer_id > $1';
    case 'status':
      return f.op === 'eq' ? "status = 'shipped'" : "status > 'p'";
    case 'created_at':
      return f.op === 'eq' ? 'created_at = $2' : "created_at >= now() - interval '7 days'";
    case 'total_cents':
      return f.op === 'eq' ? 'total_cents = 5000' : 'total_cents > 50000';
  }
}

export function toSql(input: QueryPlanInput): string {
  const cols = input.select === 'all' ? '*' : input.select.join(', ');
  let sql = `SELECT ${cols} FROM orders`;
  if (input.filters.length) sql += ` WHERE ${input.filters.map(filterSql).join(' AND ')}`;
  if (input.orderBy)
    sql += ` ORDER BY ${input.orderBy.column} ${input.orderBy.direction.toUpperCase()}`;
  if (input.limit !== null) sql += ` LIMIT ${input.limit}`;
  return `${sql};`;
}

interface IndexMatch {
  index: IndexDef;
  cond: Filter[];
  remaining: Filter[];
  selectivity: number;
  providesOrder: boolean;
  covers: boolean;
}

/** Applies the leftmost-prefix rule: equality columns can chain; a range column ends the prefix. */
export function matchIndex(input: QueryPlanInput, index: IndexDef): IndexMatch {
  const cond: Filter[] = [];
  let eqCount = 0;
  for (const col of index.columns) {
    const f = input.filters.find((x) => x.column === col);
    if (!f) break;
    cond.push(f);
    if (f.op === 'range') break;
    eqCount++;
  }
  const remaining = input.filters.filter((f) => !cond.includes(f));
  const providesOrder = !!input.orderBy && index.columns[eqCount] === input.orderBy.column;
  const needed = new Set<Column>([
    ...(input.select === 'all' ? ORDER_COLUMNS : input.select),
    ...input.filters.map((f) => f.column),
    ...(input.orderBy ? [input.orderBy.column] : []),
  ]);
  const covers = input.select !== 'all' && [...needed].every((c) => index.columns.includes(c));
  return {
    index,
    cond,
    remaining,
    selectivity: product(cond.map((f) => f.selectivity)),
    providesOrder,
    covers,
  };
}

function fmt(n: number): string {
  return n.toFixed(2);
}

function addSortAndLimit(
  scan: PlanNode,
  input: QueryPlanInput,
  ordered: boolean,
): { root: PlanNode; needsSort: boolean } {
  let root = scan;
  let needsSort = false;
  if (input.orderBy && !ordered) {
    needsSort = true;
    const n = Math.max(1, scan.rows);
    const k = input.limit !== null ? Math.min(n, 2 * input.limit) : n;
    const sortCost = 2 * CPU_OPERATOR_COST * n * Math.log2(Math.max(2, k));
    const startup = scan.totalCost + sortCost;
    root = {
      type: 'Sort',
      startupCost: startup,
      totalCost: startup + n * CPU_OPERATOR_COST,
      rows: scan.rows,
      width: scan.width,
      details: [
        `Sort Key: ${input.orderBy.column} ${input.orderBy.direction.toUpperCase()}`,
        ...(input.limit !== null ? [`Sort Method: top-N heapsort (est.)`] : []),
      ],
      children: [scan],
    };
  }
  if (input.limit !== null) {
    const fraction = Math.min(1, input.limit / Math.max(1, root.rows));
    root = {
      type: 'Limit',
      startupCost: root.startupCost,
      totalCost: root.startupCost + (root.totalCost - root.startupCost) * fraction,
      rows: Math.min(input.limit, root.rows),
      width: root.width,
      details: [],
      children: [root],
    };
  }
  return { root, needsSort };
}

export function analyzeQuery(input: QueryPlanInput): QueryPlanResult {
  const rows = Math.max(1, Math.round(input.rows));
  const rpc = clamp(input.randomPageCost, 1, 10);
  const allVisible = clamp(input.allVisibleFraction, 0, 1);
  const filters = input.filters.map((f) => ({ ...f, selectivity: clamp(f.selectivity, 1e-9, 1) }));
  const norm: QueryPlanInput = {
    ...input,
    rows,
    filters,
    randomPageCost: rpc,
    allVisibleFraction: allVisible,
  };

  const pages = heapPages(rows, input.rowWidth);
  const totalSel = product(filters.map((f) => f.selectivity));
  const outRows = Math.max(1, Math.round(rows * totalSel));
  const width =
    input.select === 'all' ? input.rowWidth : input.select.reduce((w, c) => w + COLUMN_WIDTH[c], 0);
  const filterText = (fs: Filter[]) => fs.map((f) => `(${filterSql(f)})`).join(' AND ');

  const alternatives: PlanAlternative[] = [];

  // 1. Sequential scan.
  {
    const total =
      pages * SEQ_PAGE_COST + rows * CPU_TUPLE_COST + rows * filters.length * CPU_OPERATOR_COST;
    const scan: PlanNode = {
      type: 'Seq Scan',
      target: 'orders',
      startupCost: 0,
      totalCost: total,
      rows: outRows,
      width,
      details: filters.length ? [`Filter: ${filterText(filters)}`] : [],
      children: [],
    };
    const { root, needsSort } = addSortAndLimit(scan, norm, false);
    alternatives.push({
      id: 'seq',
      access: 'seq',
      indexCond: false,
      needsSort,
      root,
      totalCost: root.totalCost,
      summary: `Seq Scan${needsSort ? ' + Sort' : ''}`,
    });
  }

  // 2. Index-based plans.
  const startup = (Math.ceil(Math.log2(rows + 1)) + 50) * CPU_OPERATOR_COST;
  for (const index of input.indexes) {
    if (index.columns.length === 0) continue;
    const m = matchIndex(norm, index);
    const usableForOrder = m.providesOrder && norm.limit !== null;
    if (m.cond.length === 0 && !usableForOrder) continue;

    const idxSel = m.cond.length ? m.selectivity : 1;
    const idxTuples = Math.max(1, rows * idxSel);
    const leafPages = indexLeafPages(rows, index.columns.length);
    const leafFetched = Math.max(1, Math.ceil(leafPages * idxSel));
    const indexCost =
      leafFetched * rpc + idxTuples * (CPU_INDEX_TUPLE_COST + m.cond.length * CPU_OPERATOR_COST);
    const corr = clamp(norm.correlation[index.columns[0] as Column] ?? 0, -1, 1);
    const corr2 = corr * corr;
    const condDetails = m.cond.length ? [`Index Cond: ${filterText(m.cond)}`] : [];
    const filterDetails = m.remaining.length ? [`Filter: ${filterText(m.remaining)}`] : [];
    const backward = !!norm.orderBy && m.providesOrder && norm.orderBy.direction === 'desc';

    const plainOrOnly: ('index' | 'index-only')[] = m.covers ? ['index', 'index-only'] : ['index'];
    for (const kind of plainOrOnly) {
      const visited = kind === 'index-only' ? idxTuples * (1 - allVisible) : idxTuples;
      const maxIO = visited * rpc;
      const minPages = Math.max(1, Math.ceil(pages * idxSel));
      const v = visited / idxTuples;
      const minIO = v * (rpc + Math.max(0, minPages - 1) * SEQ_PAGE_COST);
      const heapIO = maxIO + corr2 * (minIO - maxIO);
      const cpu = idxTuples * CPU_TUPLE_COST + idxTuples * m.remaining.length * CPU_OPERATOR_COST;
      const total = startup + indexCost + heapIO + cpu;
      const base = kind === 'index-only' ? 'Index Only Scan' : 'Index Scan';
      const type = (backward ? `${base} Backward` : base) as PlanNodeType;
      const scan: PlanNode = {
        type,
        target: `${index.name} on orders`,
        startupCost: startup,
        totalCost: total,
        rows: outRows,
        width,
        details: [
          ...condDetails,
          ...filterDetails,
          ...(kind === 'index-only' ? [`Heap Fetches (est.): ${Math.round(visited)}`] : []),
        ],
        children: [],
      };
      const { root, needsSort } = addSortAndLimit(scan, norm, m.providesOrder);
      alternatives.push({
        id: `${kind}:${index.name}`,
        access: kind,
        indexName: index.name,
        indexCond: m.cond.length > 0,
        needsSort,
        root,
        totalCost: root.totalCost,
        summary: `${base} using ${index.name}${needsSort ? ' + Sort' : ''}`,
      });
    }

    if (m.cond.length > 0) {
      const heapFetched = Math.max(
        1,
        Math.min(idxTuples, pages * (1 - Math.exp(-idxTuples / pages))),
      );
      const costPerPage =
        heapFetched >= 2 ? rpc - (rpc - SEQ_PAGE_COST) * Math.sqrt(heapFetched / pages) : rpc;
      const bitmapIndex: PlanNode = {
        type: 'Bitmap Index Scan',
        target: index.name,
        startupCost: 0,
        totalCost: startup + indexCost + idxTuples * CPU_OPERATOR_COST * 0.1,
        rows: Math.round(idxTuples),
        width: 0,
        details: condDetails,
        children: [],
      };
      const heapStartup = bitmapIndex.totalCost + BITMAP_SETUP_COST;
      const heapCost =
        heapFetched * costPerPage +
        idxTuples * (CPU_TUPLE_COST + (m.cond.length + m.remaining.length) * CPU_OPERATOR_COST);
      const scan: PlanNode = {
        type: 'Bitmap Heap Scan',
        target: 'orders',
        startupCost: heapStartup,
        totalCost: heapStartup + heapCost,
        rows: outRows,
        width,
        details: [
          `Recheck Cond: ${filterText(m.cond)}`,
          ...filterDetails,
          `Heap Pages (est.): ${Math.round(heapFetched)}`,
        ],
        children: [bitmapIndex],
      };
      const { root, needsSort } = addSortAndLimit(scan, norm, false);
      alternatives.push({
        id: `bitmap:${index.name}`,
        access: 'bitmap',
        indexName: index.name,
        indexCond: true,
        needsSort,
        root,
        totalCost: root.totalCost,
        summary: `Bitmap Heap Scan using ${index.name}${needsSort ? ' + Sort' : ''}`,
      });
    }
  }

  alternatives.sort((a, b) => a.totalCost - b.totalCost || a.id.localeCompare(b.id));
  const chosen = alternatives[0] as PlanAlternative;
  const warnings = buildWarnings(norm);

  return {
    sql: toSql(norm),
    chosen,
    alternatives,
    explain: renderExplain(chosen.root),
    reason: explainChoice(chosen, alternatives, { rows, pages, outRows, totalSel }, norm),
    warnings,
    stats: { pages, matchingRows: outRows, selectivity: totalSel },
  };
}

export function renderExplain(root: PlanNode): string {
  const lines: string[] = [];
  const walk = (node: PlanNode, depth: number) => {
    const joiner = node.type.startsWith('Index') ? 'using' : 'on';
    const head = node.target ? `${node.type} ${joiner} ${node.target}` : node.type;
    const costs = `(cost=${fmt(node.startupCost)}..${fmt(node.totalCost)} rows=${Math.round(node.rows)} width=${node.width})`;
    const pad = depth === 0 ? '' : `${' '.repeat(depth * 6 - 4)}->  `;
    lines.push(`${pad}${head}  ${costs}`);
    const detailPad = ' '.repeat(depth === 0 ? 2 : depth * 6 + 2);
    for (const d of node.details) lines.push(`${detailPad}${d}`);
    for (const c of node.children) walk(c, depth + 1);
  };
  walk(root, 0);
  return lines.join('\n');
}

function ratio(a: number, b: number): string {
  const r = a / Math.max(b, 1e-9);
  return r >= 10 ? `${Math.round(r)}x` : `${r.toFixed(1)}x`;
}

function pct(s: number): string {
  const p = s * 100;
  if (p >= 1) return `${p.toFixed(p >= 10 ? 0 : 1)}%`;
  return `${Number(p.toPrecision(2))}%`;
}

function explainChoice(
  chosen: PlanAlternative,
  all: PlanAlternative[],
  s: { rows: number; pages: number; outRows: number; totalSel: number },
  input: QueryPlanInput,
): string {
  const seq = all.find((a) => a.access === 'seq');
  const bestIndex = all.find((a) => a.access !== 'seq');
  const n = s.rows.toLocaleString('en-US');
  const m = s.outRows.toLocaleString('en-US');
  let text = '';
  switch (chosen.access) {
    case 'seq':
      if (bestIndex && !all.some((a) => a.indexCond) && input.filters.length > 0) {
        text = `Seq Scan + filter wins: no index can be searched for this WHERE clause (check the leftmost-column warning). The only index option (${bestIndex.summary}) walks the whole index in ${input.orderBy?.column ?? 'key'} order and filters rows as it goes, which costs ${ratio(
          bestIndex.totalCost,
          chosen.totalCost,
        )} more here.`;
      } else if (!bestIndex) {
        text = `Seq Scan is the only option: no index has a leading column that matches the filter${
          input.orderBy && input.limit !== null ? ' or the ORDER BY' : ''
        }, so the planner must read all ${s.pages.toLocaleString('en-US')} pages.`;
      } else {
        text = `Seq Scan wins: the filter keeps about ${pct(s.totalSel)} of rows (${m} of ${n}), so reading all ${s.pages.toLocaleString(
          'en-US',
        )} pages in order is cheaper than fetching that many rows through an index. The cheapest index plan (${bestIndex.summary}) costs ${ratio(
          bestIndex.totalCost,
          chosen.totalCost,
        )} more.`;
      }
      break;
    case 'index':
    case 'index-only': {
      const only =
        chosen.access === 'index-only'
          ? ' Every column the query needs is in the index, so most rows never touch the table (only pages not marked all-visible do).'
          : '';
      text = `${chosen.summary} wins: it finds about ${m} matching rows through the index instead of reading all ${n}.${only}${
        seq ? ` Seq Scan would cost ${ratio(seq.totalCost, chosen.totalCost)} more.` : ''
      }`;
      break;
    }
    case 'bitmap':
      text = `${chosen.summary} wins: about ${m} rows match, which is too many to fetch one by one in random order but few enough to skip part of the table. The bitmap lets the database read the needed pages in physical order.${
        seq ? ` Seq Scan would cost ${ratio(seq.totalCost, chosen.totalCost)} more.` : ''
      }`;
      break;
  }
  if (input.orderBy) {
    text += chosen.needsSort
      ? ` A Sort step is needed because no chosen index returns rows already ordered by ${input.orderBy.column}.`
      : ` No Sort step is needed: the index already returns rows in ${input.orderBy.column} order${
          input.limit !== null ? `, so the scan can stop after ${input.limit} rows` : ''
        }.`;
  }
  return text;
}

function buildWarnings(input: QueryPlanInput): string[] {
  const warnings: string[] = [];
  const filterCols = new Set(input.filters.map((f) => f.column));
  for (const index of input.indexes) {
    const m = matchIndex(input, index);
    const nonLeadingMatch = index.columns.slice(1).filter((c) => filterCols.has(c));
    if (m.cond.length === 0 && nonLeadingMatch.length > 0) {
      warnings.push(
        `${index.name} contains ${nonLeadingMatch.join(', ')}, but its leading column is ${index.columns[0]}. A B-tree index can only be searched by its leftmost columns, so it cannot serve this filter.`,
      );
    }
  }
  const seen = new Map<string, string>();
  for (const index of input.indexes) {
    const key = index.columns.join(',');
    const prev = seen.get(key);
    if (prev)
      warnings.push(
        `${index.name} duplicates ${prev}. Duplicate indexes slow down every write and give no read benefit.`,
      );
    else seen.set(key, index.name);
  }
  return warnings;
}
