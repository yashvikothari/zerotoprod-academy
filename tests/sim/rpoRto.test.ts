import { describe, expect, it } from 'vitest';
import {
  calculateRecovery,
  DEFAULT_RECOVERY_CONFIG as D,
  formatMinutes,
} from '../../src/sim/databases/rpoRto';

describe('RPO/RTO calculator', () => {
  it('uses replication lag as RPO for async failover', () => {
    const r = calculateRecovery({
      ...D,
      scenario: 'node-loss',
      replication: 'async',
      asyncLagSec: 30,
    });
    expect(r.path).toBe('failover');
    expect(r.rpoMin).toBeCloseTo(0.5);
    expect(r.rtoMin).toBe(D.detectionMin + D.promotionMin + D.repointMin);
  });

  it('has zero RPO with synchronous replication', () => {
    expect(calculateRecovery({ ...D, replication: 'sync' }).rpoMin).toBe(0);
  });

  it('ignores replicas for a bad migration and adds up the restore steps', () => {
    const r = calculateRecovery({ ...D, scenario: 'bad-migration', replication: 'async' });
    expect(r.path).toBe('restore');
    expect(r.notes.join(' ')).toMatch(/Replicas do not help/);
    // 2 + 10 + 500/2 + (4*24)/1 + 15 + 1
    expect(r.rtoMin).toBeCloseTo(374);
    expect(r.rpoMin).toBe(0);
    expect(r.rtoPass).toBe(false);
  });

  it('loses up to a full backup interval without WAL archiving', () => {
    expect(calculateRecovery({ ...D, scenario: 'bad-migration', walArchiving: false }).rpoMin).toBe(
      24 * 60,
    );
    expect(
      calculateRecovery({ ...D, scenario: 'node-loss', replication: 'none', walArchiving: false })
        .rpoMin,
    ).toBe(24 * 60);
  });

  it('adds the off-site copy delay for a region loss', () => {
    const r = calculateRecovery({ ...D, scenario: 'region-loss' });
    expect(r.rpoMin).toBe(D.walArchiveIntervalMin + D.offsiteCopyMin);
    expect(r.rpoPass).toBe(false);
  });

  it('formats durations', () => {
    expect(formatMinutes(0)).toBe('0');
    expect(formatMinutes(0.5)).toBe('30 s');
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(374)).toBe('6.2 h');
  });
});
