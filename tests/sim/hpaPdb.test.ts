import { describe, expect, it } from 'vitest';
import {
  allowedDisruptions,
  decodeBase64,
  DEFAULT_HPA_CONFIG as D,
  editConfigMap,
  encodeBase64,
  hpaDesired,
  initConfig,
  rolloutRestart,
  simulateDrain,
  simulateHpa,
  waitConfig,
} from '../../src/sim/devops/hpaPdb';

describe('HPA', () => {
  it('implements the formula with a 10% tolerance', () => {
    expect(hpaDesired(4, 90, 60)).toBe(6);
    expect(hpaDesired(4, 65, 60)).toBe(4);
    expect(hpaDesired(4, 30, 60)).toBe(2);
  });

  it('stays at minReplicas on steady traffic at target', () => {
    const r = simulateHpa({ ...D, traffic: 'steady' });
    expect(r.peakReplicas).toBe(D.minReplicas);
    expect(r.maxDroppedPct).toBe(0);
  });

  it('lags a flash sale because new pods need time to start', () => {
    const r = simulateHpa(D);
    expect(r.maxDroppedPct).toBeGreaterThan(0);
    expect(r.peakReplicas).toBe(D.maxReplicas);
    const warm = simulateHpa({ ...D, minReplicas: 8 });
    expect(warm.ticksSaturated).toBeLessThan(r.ticksSaturated);
  });

  it('caps at maxReplicas and overloads when that is too low', () => {
    const r = simulateHpa({ ...D, maxReplicas: 4 });
    expect(r.hitMax).toBe(true);
    expect(r.ticksSaturated).toBeGreaterThan(simulateHpa(D).ticksSaturated);
  });

  it('waits for the stabilization window before scaling down', () => {
    const t = simulateHpa(D).ticks;
    const endOfSale = 60;
    expect(t[endOfSale + 5]?.replicas).toBe(D.maxReplicas);
    expect(t[endOfSale + D.stabilizationTicks + 2]?.replicas).toBeLessThan(D.maxReplicas);
    const fast = simulateHpa({ ...D, stabilizationTicks: 1 }).ticks;
    expect(fast[endOfSale + 2]?.replicas).toBeLessThan(D.maxReplicas);
  });
});

describe('PDB and node drain', () => {
  it('computes allowed disruptions', () => {
    expect(
      allowedDisruptions(
        { replicas: 3, budget: { kind: 'minAvailable', value: 2 }, replacementTicks: 2 },
        3,
      ),
    ).toBe(1);
    expect(
      allowedDisruptions(
        { replicas: 3, budget: { kind: 'maxUnavailable', value: 1 }, replacementTicks: 2 },
        2,
      ),
    ).toBe(0);
  });

  it('blocks forever when minAvailable equals replicas', () => {
    const r = simulateDrain({
      replicas: 2,
      budget: { kind: 'minAvailable', value: 2 },
      replacementTicks: 2,
    });
    expect(r.completed).toBe(false);
    expect(r.steps[0]?.message).toMatch(
      /Cannot evict pod as it would violate the pod's disruption budget/,
    );
  });

  it('drains one pod at a time and never drops below the budget', () => {
    const r = simulateDrain({
      replicas: 6,
      budget: { kind: 'minAvailable', value: 5 },
      replacementTicks: 2,
    });
    expect(r.completed).toBe(true);
    expect(r.minHealthy).toBeGreaterThanOrEqual(5);
    expect(r.steps.some((s) => s.kind === 'blocked')).toBe(true);
  });
});

describe('ConfigMaps and Secrets', () => {
  it('updates env only on restart and files after the sync delay', () => {
    let c = editConfigMap(initConfig('off'), 'on');
    expect(c.envValue).toBe('off');
    c = waitConfig(c, 30);
    expect(c.fileValue).toBe('off');
    c = waitConfig(c, 30);
    expect(c.fileValue).toBe('on');
    expect(c.envValue).toBe('off');
    expect(rolloutRestart(c).envValue).toBe('on');
  });

  it('base64 is reversible by anyone', () => {
    const enc = encodeBase64('EXAMPLE-NOT-A-SECRET-001');
    expect(decodeBase64(enc)).toBe('EXAMPLE-NOT-A-SECRET-001');
    expect(decodeBase64('%%%')).toBeNull();
  });
});
