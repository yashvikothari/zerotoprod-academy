import { describe, expect, it } from 'vitest';
import {
  readsBy,
  runScenario,
  SCENARIOS,
  verdict,
  type Isolation,
} from '../../src/sim/databases/transactions';

const scenario = (id: string) => SCENARIOS.find((s) => s.id === id)!;
const run = (id: string, iso: Isolation) => {
  const s = runScenario(scenario(id), iso);
  return { s, v: verdict(scenario(id), s) };
};

describe('transaction engine', () => {
  it('loses an update under Read Committed with read-modify-write', () => {
    const { s, v } = run('lost-update', 'read-committed');
    expect(v.rows['SKU-101']).toBe(9);
    expect(v.invariantHeld).toBe(false);
    expect(s.events.some((e) => e.kind === 'wait')).toBe(true);
    expect(s.events.some((e) => e.kind === 'resume')).toBe(true);
  });

  it('turns the lost update into a serialization failure under Repeatable Read and Serializable', () => {
    for (const iso of ['repeatable-read', 'serializable'] as const) {
      const { s, v } = run('lost-update', iso);
      expect(v.invariantHeld).toBe(true);
      expect(v.failedSessions).toEqual(['B']);
      expect(
        s.events.some((e) =>
          e.result.includes('could not serialize access due to concurrent update'),
        ),
      ).toBe(true);
    }
  });

  it('keeps both sales with an atomic UPDATE or FOR UPDATE under Read Committed', () => {
    expect(run('atomic-update', 'read-committed').v).toMatchObject({
      invariantHeld: true,
      rows: { 'SKU-101': 8 },
      failedSessions: [],
    });
    expect(run('for-update', 'read-committed').v).toMatchObject({
      invariantHeld: true,
      rows: { 'SKU-101': 8 },
    });
  });

  it('shows a non-repeatable read only under Read Committed', () => {
    expect(readsBy(run('non-repeatable', 'read-committed').s, 'A')).toEqual([
      'value = 10',
      'value = 9',
    ]);
    expect(readsBy(run('non-repeatable', 'repeatable-read').s, 'A')).toEqual([
      'value = 10',
      'value = 10',
    ]);
  });

  it('allows write skew under Repeatable Read but not under Serializable', () => {
    expect(run('write-skew', 'repeatable-read').v.invariantHeld).toBe(false);
    const ser = run('write-skew', 'serializable');
    expect(ser.v.invariantHeld).toBe(true);
    expect(ser.v.failedSessions).toEqual(['B']);
  });

  it('runs a prefix of the steps and is deterministic', () => {
    const sc = scenario('lost-update');
    expect(runScenario(sc, 'read-committed', 3).events).toHaveLength(3);
    expect(runScenario(sc, 'serializable')).toEqual(runScenario(sc, 'serializable'));
  });

  it('detects a deadlock', () => {
    const sc = {
      ...scenario('atomic-update'),
      initial: { x: 1, y: 1 },
      steps: [
        { session: 'A' as const, op: { kind: 'begin' as const } },
        { session: 'B' as const, op: { kind: 'begin' as const } },
        { session: 'A' as const, op: { kind: 'write-atomic' as const, row: 'x', delta: 1 } },
        { session: 'B' as const, op: { kind: 'write-atomic' as const, row: 'y', delta: 1 } },
        { session: 'A' as const, op: { kind: 'write-atomic' as const, row: 'y', delta: 1 } },
        { session: 'B' as const, op: { kind: 'write-atomic' as const, row: 'x', delta: 1 } },
      ],
    };
    const s = runScenario(sc, 'read-committed');
    expect(s.events.some((e) => e.result === 'ERROR: deadlock detected')).toBe(true);
  });
});
