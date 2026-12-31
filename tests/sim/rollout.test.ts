import { describe, expect, it } from 'vitest';
import {
  compareStrategies,
  DEFAULT_ROLLOUT_CONFIG as D,
  simulateRollout,
} from '../../src/sim/devops/rollout';

describe('rollout simulator', () => {
  it('is deterministic for a seed', () => {
    expect(simulateRollout(D)).toEqual(simulateRollout(D));
  });

  it('rolls back a bad canary before it reaches 25% of traffic', () => {
    const r = simulateRollout({ ...D, release: 'bad' });
    expect(r.outcome).toBe('rolled-back');
    expect(
      Math.max(...r.ticks.filter((t) => t.phase !== 'rolled-back').map((t) => t.weight)),
    ).toBeLessThanOrEqual(5);
    expect(r.ticks.at(-1)?.weight).toBe(0);
  });

  it('promotes a good canary through every step', () => {
    const r = simulateRollout({ ...D, release: 'good' });
    expect(r.outcome).toBe('promoted');
    expect(new Set(r.ticks.map((t) => t.weight))).toEqual(new Set([5, 25, 50, 100]));
    expect(r.affectedRequests).toBe(0);
  });

  it('catches a slow release with the latency threshold', () => {
    const r = simulateRollout({ ...D, release: 'slow' });
    expect(r.outcome).toBe('rolled-back');
    expect(r.log[0]).toMatch(/p95/);
  });

  it('canary has the smallest blast radius, big-bang the largest', () => {
    const c = compareStrategies({ ...D, release: 'bad' });
    expect(c.canary.affectedRequests).toBeLessThan(c['blue-green'].affectedRequests);
    expect(c['blue-green'].affectedRequests).toBeLessThan(c['big-bang'].affectedRequests);
    expect(c['blue-green'].peakExtraCapacityPct).toBe(100);
  });

  it('never rolls back a good release on 5% steps with two required failures across seeds', () => {
    for (let seed = 0; seed < 50; seed++) {
      expect(simulateRollout({ ...D, release: 'good', seed }).outcome).toBe('promoted');
    }
  });
});
