import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BLOAT_CONFIG,
  simulateBloat,
  vacuumTriggerAt,
} from '../../src/sim/databases/mvccBloat';

describe('MVCC bloat simulator', () => {
  it('uses the autovacuum trigger formula', () => {
    expect(vacuumTriggerAt({ threshold: 50, scaleFactor: 0.2, liveRows: 100_000 })).toBe(20_050);
  });

  it('vacuums regularly and reuses space when nothing holds the horizon', () => {
    const r = simulateBloat({ ...DEFAULT_BLOAT_CONFIG, longTx: null });
    expect(r.vacuumRuns).toBeGreaterThan(5);
    expect(r.blockedRuns).toBe(0);
    expect(r.peakDead).toBeLessThanOrEqual(r.triggerAt + DEFAULT_BLOAT_CONFIG.updatesPerTick);
  });

  it('removes nothing while a long transaction is open, and the table only grows', () => {
    const r = simulateBloat(DEFAULT_BLOAT_CONFIG);
    const during = r.ticks.filter((t) => t.longTxOpen && t.vacuum && t.tick > 40);
    expect(during.length).toBeGreaterThan(0);
    expect(during.every((t) => t.vacuum?.removed === 0)).toBe(true);
    expect(r.blockedRuns).toBeGreaterThan(0);
    const sizes = r.ticks.map((t) => t.size);
    expect(sizes.every((v, i) => i === 0 || v >= (sizes[i - 1] ?? 0))).toBe(true);
    expect(r.finalSizeMb).toBeGreaterThan(
      simulateBloat({ ...DEFAULT_BLOAT_CONFIG, longTx: null }).finalSizeMb * 1.5,
    );
  });

  it('cleans up once the long transaction ends', () => {
    const r = simulateBloat(DEFAULT_BLOAT_CONFIG);
    const after = r.ticks.find((t) => t.tick >= 90 && t.vacuum);
    expect(after?.vacuum?.removed).toBeGreaterThan(100_000);
  });

  it('keeps fewer dead tuples with a lower scale factor', () => {
    const lazy = simulateBloat({ ...DEFAULT_BLOAT_CONFIG, longTx: null });
    const eager = simulateBloat({ ...DEFAULT_BLOAT_CONFIG, longTx: null, scaleFactor: 0.02 });
    expect(eager.peakDead).toBeLessThan(lazy.peakDead);
    expect(eager.finalSizeMb).toBeLessThan(lazy.finalSizeMb);
  });
});
