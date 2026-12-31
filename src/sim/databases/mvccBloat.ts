/**
 * MVCC, autovacuum and table bloat simulator for the ShopStack `carts` table.
 * One tick is one minute. Every UPDATE writes a new row version and leaves the old one dead.
 * Autovacuum turns dead versions into reusable free space, but only versions that no running
 * transaction can still see (older than the xmin horizon). Vacuum never shrinks the file.
 */

export interface BloatConfig {
  liveRows: number;
  updatesPerTick: number;
  /** autovacuum_vacuum_threshold (PostgreSQL default 50). */
  threshold: number;
  /** autovacuum_vacuum_scale_factor (PostgreSQL default 0.2). */
  scaleFactor: number;
  /** How often the autovacuum launcher checks the table, in ticks (autovacuum_naptime, default 1 min). */
  naptimeTicks: number;
  /** A transaction left open (for example an idle-in-transaction session). Null for none. */
  longTx: { start: number; end: number } | null;
  ticks: number;
  /** Bytes per row version, used only to show sizes. */
  rowBytes: number;
}

export const DEFAULT_BLOAT_CONFIG: BloatConfig = {
  liveRows: 100_000,
  updatesPerTick: 2_000,
  threshold: 50,
  scaleFactor: 0.2,
  naptimeTicks: 1,
  longTx: { start: 30, end: 90 },
  ticks: 120,
  rowBytes: 200,
};

export interface BloatTick {
  tick: number;
  live: number;
  dead: number;
  free: number;
  /** Total row slots in the table file: live + dead + free. Never decreases. */
  size: number;
  sizeMb: number;
  bloatPct: number;
  vacuum: null | { removed: number; blocked: number };
  longTxOpen: boolean;
}

export interface BloatResult {
  ticks: BloatTick[];
  vacuumRuns: number;
  blockedRuns: number;
  peakDead: number;
  finalSizeMb: number;
  startSizeMb: number;
  triggerAt: number;
}

export function vacuumTriggerAt(
  config: Pick<BloatConfig, 'threshold' | 'scaleFactor' | 'liveRows'>,
): number {
  return Math.floor(config.threshold + config.scaleFactor * config.liveRows);
}

export function simulateBloat(config: BloatConfig): BloatResult {
  const live = Math.max(1, Math.round(config.liveRows));
  const updates = Math.max(0, Math.round(config.updatesPerTick));
  const trigger = vacuumTriggerAt({ ...config, liveRows: live });
  const mb = (slots: number) => (slots * config.rowBytes) / (1024 * 1024);

  /** Dead versions grouped by the tick that created them, so we can apply the xmin horizon. */
  const deadByTick = new Map<number, number>();
  let dead = 0;
  let free = 0;
  let size = live;
  let vacuumRuns = 0;
  let blockedRuns = 0;
  let peakDead = 0;
  const out: BloatTick[] = [];

  for (let tick = 1; tick <= config.ticks; tick++) {
    // Each update creates a new version (reusing free space first) and leaves one dead version.
    const reused = Math.min(free, updates);
    free -= reused;
    size += updates - reused;
    dead += updates;
    deadByTick.set(tick, (deadByTick.get(tick) ?? 0) + updates);

    const longTxOpen = !!config.longTx && tick >= config.longTx.start && tick < config.longTx.end;
    let vacuum: BloatTick['vacuum'] = null;
    if (tick % Math.max(1, config.naptimeTicks) === 0 && dead > trigger) {
      // Versions that died after the long transaction's snapshot are still visible to it.
      const horizon = longTxOpen && config.longTx ? config.longTx.start : Number.POSITIVE_INFINITY;
      let removed = 0;
      for (const [t, n] of deadByTick) {
        if (t < horizon) {
          removed += n;
          deadByTick.delete(t);
        }
      }
      dead -= removed;
      free += removed;
      vacuumRuns++;
      if (removed === 0) blockedRuns++;
      vacuum = { removed, blocked: dead };
    }
    peakDead = Math.max(peakDead, dead);
    out.push({
      tick,
      live,
      dead,
      free,
      size,
      sizeMb: mb(size),
      bloatPct: size ? (100 * (dead + free)) / size : 0,
      vacuum,
      longTxOpen,
    });
  }
  return {
    ticks: out,
    vacuumRuns,
    blockedRuns,
    peakDead,
    finalSizeMb: mb(size),
    startSizeMb: mb(live),
    triggerAt: trigger,
  };
}
