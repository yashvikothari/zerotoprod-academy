import { describe, expect, it } from 'vitest';
import { DEFAULT_POOL_CONFIG, erlangC, simulatePool } from '../../src/sim/databases/poolSim';

describe('pool simulator', () => {
  it('computes Erlang C correctly for known values', () => {
    expect(erlangC(1, 0.5)).toBeCloseTo(0.5, 6);
    expect(erlangC(2, 1)).toBeCloseTo(1 / 3, 6);
    expect(erlangC(5, 6)).toBe(1);
    expect(erlangC(5, 0)).toBe(0);
  });

  it('refuses connections when replicas x pool exceed max_connections minus reserved', () => {
    const r = simulatePool(DEFAULT_POOL_CONFIG);
    expect(r.clientConnections).toBe(120);
    expect(r.availableSlots).toBe(97);
    expect(r.refusedConnections).toBe(23);
    expect(r.errors[0]).toMatch(/too many clients already/);
  });

  it('fits through PgBouncer in transaction mode with a small server pool', () => {
    const r = simulatePool({
      ...DEFAULT_POOL_CONFIG,
      pgbouncer: true,
      poolMode: 'transaction',
      defaultPoolSize: 20,
    });
    expect(r.serverConnections).toBe(20);
    expect(r.refusedConnections).toBe(0);
    expect(r.offeredLoad).toBeCloseTo(12);
    expect(r.utilization).toBeCloseTo(0.6);
    expect(r.errorRate).toBeLessThan(0.001);
  });

  it('becomes unstable when offered load exceeds the pool', () => {
    const r = simulatePool({ ...DEFAULT_POOL_CONFIG, pgbouncer: true, defaultPoolSize: 10 });
    expect(r.stable).toBe(false);
    expect(r.errorRate).toBeGreaterThan(0.1);
    expect(r.errors.join(' ')).toMatch(/Overloaded/);
  });

  it('waits grow sharply near full utilization', () => {
    const at60 = simulatePool({ ...DEFAULT_POOL_CONFIG, pgbouncer: true, defaultPoolSize: 20 });
    const at92 = simulatePool({ ...DEFAULT_POOL_CONFIG, pgbouncer: true, defaultPoolSize: 13 });
    expect(at92.meanWaitMs).toBeGreaterThan(at60.meanWaitMs * 20);
  });

  it('does not help in session mode with long-lived app pools', () => {
    const r = simulatePool({
      ...DEFAULT_POOL_CONFIG,
      pgbouncer: true,
      poolMode: 'session',
      defaultPoolSize: 20,
    });
    expect(r.errorRate).toBeGreaterThan(0.5);
    expect(r.notes.join(' ')).toMatch(/Session mode/);
  });
});
