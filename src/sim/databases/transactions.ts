/**
 * Two-session transaction simulator with PostgreSQL-like isolation semantics.
 * Teaching model: row-level locks, snapshots taken at the first statement, first-updater-wins
 * under Repeatable Read, and a simplified read/write-dependency check for Serializable.
 */

export type Isolation = 'read-committed' | 'repeatable-read' | 'serializable';
export type SessionId = 'A' | 'B';

export type Op =
  | { kind: 'begin' }
  | { kind: 'read'; row: string }
  | { kind: 'read-for-update'; row: string }
  | { kind: 'read-sum' }
  | { kind: 'write-from-var'; row: string; delta: number }
  | { kind: 'write-atomic'; row: string; delta: number }
  | { kind: 'set'; row: string; value: number }
  | { kind: 'commit' }
  | { kind: 'rollback' };

export interface Step {
  session: SessionId;
  op: Op;
}

export interface Scenario {
  id: string;
  title: string;
  description: string;
  table: string;
  initial: Record<string, number>;
  steps: Step[];
  /** What a correct outcome looks like, checked against the final committed rows. */
  invariant: {
    text: string;
    check: (rows: Record<string, number>, committed: Record<SessionId, boolean>) => boolean;
  };
}

export type EventKind = 'ok' | 'wait' | 'resume' | 'error' | 'info';

export interface TimelineEvent {
  index: number;
  session: SessionId;
  sql: string;
  result: string;
  kind: EventKind;
}

interface Version {
  value: number;
  commitSeq: number;
  by: SessionId | 'init';
}

interface Tx {
  status: 'idle' | 'active' | 'aborted';
  snapshot: number | null;
  startSeq: number;
  writes: Record<string, number>;
  readSet: Set<string>;
  writeSet: Set<string>;
  variable: number | null;
  waiting: Op | null;
  queue: Op[];
}

export interface TxState {
  isolation: Isolation;
  versions: Record<string, Version[]>;
  locks: Record<string, SessionId>;
  seq: number;
  tx: Record<SessionId, Tx>;
  committedLog: {
    session: SessionId;
    seq: number;
    startSeq: number;
    readSet: string[];
    writeSet: string[];
  }[];
  events: TimelineEvent[];
  outcome: Record<SessionId, 'none' | 'committed' | 'rolled-back' | 'failed'>;
}

const other = (s: SessionId): SessionId => (s === 'A' ? 'B' : 'A');

function newTx(): Tx {
  return {
    status: 'idle',
    snapshot: null,
    startSeq: 0,
    writes: {},
    readSet: new Set(),
    writeSet: new Set(),
    variable: null,
    waiting: null,
    queue: [],
  };
}

export function sqlFor(op: Op, table: string, variable?: number | null): string {
  switch (op.kind) {
    case 'begin':
      return 'BEGIN;';
    case 'read':
      return `SELECT value FROM ${table} WHERE key = '${op.row}';`;
    case 'read-for-update':
      return `SELECT value FROM ${table} WHERE key = '${op.row}' FOR UPDATE;`;
    case 'read-sum':
      return `SELECT sum(value) FROM ${table};`;
    case 'write-from-var':
      return `UPDATE ${table} SET value = ${variable ?? ':v'} ${op.delta < 0 ? '-' : '+'} ${Math.abs(op.delta)} WHERE key = '${op.row}';`;
    case 'write-atomic':
      return `UPDATE ${table} SET value = value ${op.delta < 0 ? '-' : '+'} ${Math.abs(op.delta)} WHERE key = '${op.row}';`;
    case 'set':
      return `UPDATE ${table} SET value = ${op.value} WHERE key = '${op.row}';`;
    case 'commit':
      return 'COMMIT;';
    case 'rollback':
      return 'ROLLBACK;';
  }
}

export function initTx(initial: Record<string, number>, isolation: Isolation): TxState {
  const versions: Record<string, Version[]> = {};
  for (const [k, v] of Object.entries(initial))
    versions[k] = [{ value: v, commitSeq: 0, by: 'init' }];
  return {
    isolation,
    versions,
    locks: {},
    seq: 0,
    tx: { A: newTx(), B: newTx() },
    committedLog: [],
    events: [],
    outcome: { A: 'none', B: 'none' },
  };
}

function latestCommitted(s: TxState, row: string): Version {
  const list = s.versions[row] ?? [];
  return list[list.length - 1] ?? { value: 0, commitSeq: 0, by: 'init' };
}

function visible(s: TxState, session: SessionId, row: string): number {
  const t = s.tx[session];
  if (row in t.writes) return t.writes[row] as number;
  if (s.isolation === 'read-committed' || t.snapshot === null) return latestCommitted(s, row).value;
  const list = s.versions[row] ?? [];
  for (let i = list.length - 1; i >= 0; i--) {
    const v = list[i] as Version;
    if (v.commitSeq <= t.snapshot) return v.value;
  }
  return 0;
}

export function committedRows(s: TxState): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of Object.keys(s.versions)) out[k] = latestCommitted(s, k).value;
  return out;
}

function releaseLocks(s: TxState, session: SessionId) {
  for (const [row, holder] of Object.entries(s.locks)) if (holder === session) delete s.locks[row];
}

function abort(s: TxState, session: SessionId, index: number, sql: string, message: string) {
  const t = s.tx[session];
  t.status = 'aborted';
  t.writes = {};
  t.waiting = null;
  releaseLocks(s, session);
  s.outcome[session] = 'failed';
  s.events.push({ index, session, sql, result: message, kind: 'error' });
}

/** Under RR/Serializable a row changed by a transaction that committed after our snapshot cannot be updated. */
function concurrentlyUpdated(s: TxState, session: SessionId, row: string): boolean {
  const t = s.tx[session];
  if (s.isolation === 'read-committed' || t.snapshot === null) return false;
  return latestCommitted(s, row).commitSeq > t.snapshot;
}

type ExecResult = 'done' | 'blocked';

function exec(
  s: TxState,
  session: SessionId,
  op: Op,
  index: number,
  resumed: boolean,
  table: string,
): ExecResult {
  const t = s.tx[session];
  const sql = sqlFor(op, table, t.variable);
  const push = (result: string, kind: EventKind = resumed ? 'resume' : 'ok') =>
    s.events.push({ index, session, sql, result, kind });

  if (op.kind === 'begin') {
    Object.assign(t, newTx(), { status: 'active', startSeq: s.seq });
    s.outcome[session] = 'none';
    push('BEGIN');
    return 'done';
  }
  if (t.status === 'idle') {
    push('WARNING: there is no transaction in progress', 'info');
    return 'done';
  }
  if (t.status === 'aborted') {
    if (op.kind === 'commit' || op.kind === 'rollback') {
      t.status = 'idle';
      push('ROLLBACK (the transaction had already failed)', 'info');
      return 'done';
    }
    push(
      'ERROR: current transaction is aborted, commands ignored until end of transaction block',
      'error',
    );
    return 'done';
  }
  if (t.snapshot === null && op.kind !== 'commit' && op.kind !== 'rollback') t.snapshot = s.seq;

  const needsLock =
    op.kind === 'read-for-update' ||
    op.kind === 'write-from-var' ||
    op.kind === 'write-atomic' ||
    op.kind === 'set';
  if (needsLock) {
    const row = op.row;
    const holder = s.locks[row];
    if (holder && holder !== session) {
      if (s.tx[holder].waiting) {
        abort(s, session, index, sql, 'ERROR: deadlock detected');
        return 'done';
      }
      t.waiting = op;
      s.events.push({
        index,
        session,
        sql,
        result: `waiting: session ${holder} holds a lock on '${row}'`,
        kind: 'wait',
      });
      return 'blocked';
    }
    if (concurrentlyUpdated(s, session, row)) {
      abort(s, session, index, sql, 'ERROR: could not serialize access due to concurrent update');
      return 'done';
    }
    s.locks[row] = session;
  }

  switch (op.kind) {
    case 'read': {
      const v = visible(s, session, op.row);
      t.variable = v;
      t.readSet.add(op.row);
      push(`value = ${v}`);
      return 'done';
    }
    case 'read-for-update': {
      const v =
        s.isolation === 'read-committed'
          ? latestCommitted(s, op.row).value
          : visible(s, session, op.row);
      t.variable = v;
      t.readSet.add(op.row);
      push(`value = ${v} (row locked)`);
      return 'done';
    }
    case 'read-sum': {
      let sum = 0;
      for (const k of Object.keys(s.versions)) {
        sum += visible(s, session, k);
        t.readSet.add(k);
      }
      t.variable = sum;
      push(`sum = ${sum}`);
      return 'done';
    }
    case 'write-from-var': {
      const base = t.variable ?? visible(s, session, op.row);
      t.writes[op.row] = base + op.delta;
      t.writeSet.add(op.row);
      push(`UPDATE 1 (value is now ${base + op.delta} in this transaction)`);
      return 'done';
    }
    case 'write-atomic': {
      const current =
        s.isolation === 'read-committed' && !(op.row in t.writes)
          ? latestCommitted(s, op.row).value
          : visible(s, session, op.row);
      t.writes[op.row] = current + op.delta;
      t.writeSet.add(op.row);
      push(`UPDATE 1 (value is now ${current + op.delta} in this transaction)`);
      return 'done';
    }
    case 'set': {
      t.writes[op.row] = op.value;
      t.writeSet.add(op.row);
      push(`UPDATE 1 (value is now ${op.value} in this transaction)`);
      return 'done';
    }
    case 'rollback': {
      t.status = 'idle';
      t.writes = {};
      releaseLocks(s, session);
      s.outcome[session] = 'rolled-back';
      push('ROLLBACK');
      return 'done';
    }
    case 'commit': {
      if (s.isolation === 'serializable' && hasDangerousDependency(s, session)) {
        abort(
          s,
          session,
          index,
          sql,
          'ERROR: could not serialize access due to read/write dependencies among transactions',
        );
        t.status = 'idle';
        return 'done';
      }
      s.seq++;
      for (const [row, value] of Object.entries(t.writes)) {
        (s.versions[row] ??= []).push({ value, commitSeq: s.seq, by: session });
      }
      s.committedLog.push({
        session,
        seq: s.seq,
        startSeq: t.snapshot ?? t.startSeq,
        readSet: [...t.readSet],
        writeSet: [...t.writeSet],
      });
      t.status = 'idle';
      t.writes = {};
      releaseLocks(s, session);
      s.outcome[session] = 'committed';
      push('COMMIT');
      return 'done';
    }
  }
}

/** Simplified SSI: abort if a concurrent, already-committed transaction both read what we wrote and wrote what we read. */
function hasDangerousDependency(s: TxState, session: SessionId): boolean {
  const t = s.tx[session];
  const start = t.snapshot ?? t.startSeq;
  return s.committedLog.some(
    (c) =>
      c.session !== session &&
      c.seq > start &&
      c.writeSet.some((r) => t.readSet.has(r)) &&
      c.readSet.some((r) => t.writeSet.has(r)),
  );
}

function drain(s: TxState, session: SessionId, index: number, table: string) {
  const t = s.tx[session];
  while (!t.waiting && t.queue.length > 0) {
    const op = t.queue.shift() as Op;
    if (exec(s, session, op, index, false, table) === 'blocked') return;
  }
}

function tryResume(s: TxState, session: SessionId, index: number, table: string) {
  const t = s.tx[session];
  if (!t.waiting) return;
  const op = t.waiting;
  t.waiting = null;
  if (exec(s, session, op, index, true, table) === 'done') drain(s, session, index, table);
}

/** Runs the first `count` steps of a scenario. Pure: returns a new state each call. */
export function runScenario(
  scenario: Scenario,
  isolation: Isolation,
  count = scenario.steps.length,
): TxState {
  const s = initTx(scenario.initial, isolation);
  scenario.steps.slice(0, count).forEach((step, index) => {
    const t = s.tx[step.session];
    t.queue.push(step.op);
    if (t.waiting) {
      s.events.push({
        index,
        session: step.session,
        sql: sqlFor(step.op, scenario.table, t.variable),
        result: 'queued: this session is still waiting',
        kind: 'info',
      });
      return;
    }
    drain(s, step.session, index, scenario.table);
    const peer = other(step.session);
    if (s.tx[peer].waiting && !s.locks[(s.tx[peer].waiting as { row: string }).row])
      tryResume(s, peer, index, scenario.table);
  });
  return s;
}

export interface ScenarioVerdict {
  rows: Record<string, number>;
  invariantHeld: boolean;
  failedSessions: SessionId[];
  summary: string;
}

export function verdict(scenario: Scenario, s: TxState): ScenarioVerdict {
  const rows = committedRows(s);
  const committed = { A: s.outcome.A === 'committed', B: s.outcome.B === 'committed' };
  const failedSessions = (['A', 'B'] as SessionId[]).filter((x) => s.outcome[x] === 'failed');
  const held = scenario.invariant.check(rows, committed);
  const state = Object.entries(rows)
    .map(([k, v]) => `${k} = ${v}`)
    .join(', ');
  const summary = held
    ? failedSessions.length
      ? `Correct, because the database refused the unsafe interleaving: session ${failedSessions.join(' and ')} failed and the application must retry it. Final: ${state}.`
      : `Correct. Final: ${state}.`
    : `Wrong result: ${scenario.invariant.text} Final: ${state}.`;
  return { rows, invariantHeld: held, failedSessions, summary };
}

const both = (c: Record<SessionId, boolean>) => c.A && c.B;

export const SCENARIOS: Scenario[] = [
  {
    id: 'lost-update',
    title: 'Lost update at checkout',
    description:
      'Two checkouts read the stock of SKU-101 into the app, subtract 1, and write it back.',
    table: 'stock',
    initial: { 'SKU-101': 10 },
    steps: [
      { session: 'A', op: { kind: 'begin' } },
      { session: 'B', op: { kind: 'begin' } },
      { session: 'A', op: { kind: 'read', row: 'SKU-101' } },
      { session: 'B', op: { kind: 'read', row: 'SKU-101' } },
      { session: 'A', op: { kind: 'write-from-var', row: 'SKU-101', delta: -1 } },
      { session: 'B', op: { kind: 'write-from-var', row: 'SKU-101', delta: -1 } },
      { session: 'A', op: { kind: 'commit' } },
      { session: 'B', op: { kind: 'commit' } },
    ],
    invariant: {
      text: 'two units were sold, so stock should drop by exactly the number of committed checkouts.',
      check: (r, c) => (r['SKU-101'] ?? 0) === 10 - (c.A ? 1 : 0) - (c.B ? 1 : 0),
    },
  },
  {
    id: 'atomic-update',
    title: 'Fix: atomic UPDATE',
    description: 'Each checkout lets the database do the arithmetic: SET value = value - 1.',
    table: 'stock',
    initial: { 'SKU-101': 10 },
    steps: [
      { session: 'A', op: { kind: 'begin' } },
      { session: 'B', op: { kind: 'begin' } },
      { session: 'A', op: { kind: 'write-atomic', row: 'SKU-101', delta: -1 } },
      { session: 'B', op: { kind: 'write-atomic', row: 'SKU-101', delta: -1 } },
      { session: 'A', op: { kind: 'commit' } },
      { session: 'B', op: { kind: 'commit' } },
    ],
    invariant: {
      text: 'stock should drop by exactly the number of committed checkouts.',
      check: (r, c) => (r['SKU-101'] ?? 0) === 10 - (c.A ? 1 : 0) - (c.B ? 1 : 0),
    },
  },
  {
    id: 'for-update',
    title: 'Fix: SELECT ... FOR UPDATE',
    description:
      'Each checkout locks the row while it reads, so the second one waits for the first.',
    table: 'stock',
    initial: { 'SKU-101': 10 },
    steps: [
      { session: 'A', op: { kind: 'begin' } },
      { session: 'B', op: { kind: 'begin' } },
      { session: 'A', op: { kind: 'read-for-update', row: 'SKU-101' } },
      { session: 'B', op: { kind: 'read-for-update', row: 'SKU-101' } },
      { session: 'A', op: { kind: 'write-from-var', row: 'SKU-101', delta: -1 } },
      { session: 'A', op: { kind: 'commit' } },
      { session: 'B', op: { kind: 'write-from-var', row: 'SKU-101', delta: -1 } },
      { session: 'B', op: { kind: 'commit' } },
    ],
    invariant: {
      text: 'stock should drop by exactly the number of committed checkouts.',
      check: (r, c) => (r['SKU-101'] ?? 0) === 10 - (c.A ? 1 : 0) - (c.B ? 1 : 0),
    },
  },
  {
    id: 'non-repeatable',
    title: 'Non-repeatable read in a report',
    description: 'A sales report reads the stock twice while a checkout commits in between.',
    table: 'stock',
    initial: { 'SKU-101': 10 },
    steps: [
      { session: 'A', op: { kind: 'begin' } },
      { session: 'A', op: { kind: 'read', row: 'SKU-101' } },
      { session: 'B', op: { kind: 'begin' } },
      { session: 'B', op: { kind: 'write-atomic', row: 'SKU-101', delta: -1 } },
      { session: 'B', op: { kind: 'commit' } },
      { session: 'A', op: { kind: 'read', row: 'SKU-101' } },
      { session: 'A', op: { kind: 'commit' } },
    ],
    invariant: {
      text: 'the checkout must still be saved.',
      check: (r, c) => (r['SKU-101'] ?? 0) === (c.B ? 9 : 10),
    },
  },
  {
    id: 'write-skew',
    title: 'Write skew: the last featured product',
    description:
      'Rule: at least one product stays on the homepage. Two admins each see 2 featured products and each unfeature a different one.',
    table: 'featured',
    initial: { 'SKU-101': 1, 'SKU-204': 1 },
    steps: [
      { session: 'A', op: { kind: 'begin' } },
      { session: 'B', op: { kind: 'begin' } },
      { session: 'A', op: { kind: 'read-sum' } },
      { session: 'B', op: { kind: 'read-sum' } },
      { session: 'A', op: { kind: 'set', row: 'SKU-101', value: 0 } },
      { session: 'B', op: { kind: 'set', row: 'SKU-204', value: 0 } },
      { session: 'A', op: { kind: 'commit' } },
      { session: 'B', op: { kind: 'commit' } },
    ],
    invariant: {
      text: 'at least one product must stay featured (sum of value must be 1 or more).',
      check: (r, c) => !both(c) || Object.values(r).reduce((a, b) => a + b, 0) >= 1,
    },
  },
];

/** The non-repeatable-read scenario's two reads by session A, for the widget to compare. */
export function readsBy(s: TxState, session: SessionId): string[] {
  return s.events
    .filter((e) => e.session === session && /^value = /.test(e.result))
    .map((e) => e.result);
}
