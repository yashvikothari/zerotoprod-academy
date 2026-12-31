/**
 * RPO/RTO calculator for orders-db. All durations are in minutes unless noted.
 * Worst case: the failure happens just before the next backup or WAL archive would have run.
 */

export type Scenario = 'node-loss' | 'bad-migration' | 'region-loss';
export type Replication = 'none' | 'async' | 'sync';

export interface RecoveryConfig {
  scenario: Scenario;
  dbSizeGb: number;
  fullBackupIntervalH: number;
  /** WAL archiving (needed for point-in-time recovery). */
  walArchiving: boolean;
  /** archive_timeout: a WAL segment is shipped at least this often. */
  walArchiveIntervalMin: number;
  replication: Replication;
  asyncLagSec: number;
  detectionMin: number;
  promotionMin: number;
  /** DNS TTL expiry or PgBouncer reload so clients reach the new primary. */
  repointMin: number;
  provisionMin: number;
  restoreGbPerMin: number;
  walGbPerHour: number;
  walReplayGbPerMin: number;
  verifyMin: number;
  /** Time to copy the latest backup or WAL segment to the off-site location. */
  offsiteCopyMin: number;
  targetRpoMin: number;
  targetRtoMin: number;
}

export const DEFAULT_RECOVERY_CONFIG: RecoveryConfig = {
  scenario: 'node-loss',
  dbSizeGb: 500,
  fullBackupIntervalH: 24,
  walArchiving: true,
  walArchiveIntervalMin: 5,
  replication: 'async',
  asyncLagSec: 2,
  detectionMin: 2,
  promotionMin: 1,
  repointMin: 1,
  provisionMin: 10,
  restoreGbPerMin: 2,
  walGbPerHour: 4,
  walReplayGbPerMin: 1,
  verifyMin: 15,
  offsiteCopyMin: 5,
  targetRpoMin: 5,
  targetRtoMin: 60,
};

export interface RecoveryStep {
  label: string;
  minutes: number;
  detail: string;
}

export interface RecoveryResult {
  path: 'failover' | 'restore';
  rpoMin: number;
  rpoExplanation: string;
  rtoMin: number;
  steps: RecoveryStep[];
  rpoPass: boolean;
  rtoPass: boolean;
  notes: string[];
}

function restoreSteps(c: RecoveryConfig): RecoveryStep[] {
  const baseRestore = c.dbSizeGb / Math.max(0.01, c.restoreGbPerMin);
  // Worst case: replay all WAL generated since the last base backup.
  const walGb = c.walArchiving ? c.walGbPerHour * c.fullBackupIntervalH : 0;
  const replay = walGb / Math.max(0.01, c.walReplayGbPerMin);
  const steps: RecoveryStep[] = [
    {
      label: 'Detect',
      minutes: c.detectionMin,
      detail: 'Alert fires and someone confirms the problem.',
    },
    {
      label: 'Provision',
      minutes: c.provisionMin,
      detail: 'Create a new database server with empty storage.',
    },
    {
      label: 'Restore base backup',
      minutes: baseRestore,
      detail: `${c.dbSizeGb} GB at ${c.restoreGbPerMin} GB/min.`,
    },
  ];
  if (c.walArchiving) {
    steps.push({
      label: 'Replay WAL',
      minutes: replay,
      detail: `Up to ${walGb.toFixed(0)} GB of WAL since the last base backup at ${c.walReplayGbPerMin} GB/min.`,
    });
  }
  steps.push(
    {
      label: 'Verify',
      minutes: c.verifyMin,
      detail: 'Row counts, smoke queries, application checks.',
    },
    {
      label: 'Repoint clients',
      minutes: c.repointMin,
      detail: 'Update DNS or PgBouncer to the restored server.',
    },
  );
  return steps;
}

export function calculateRecovery(c: RecoveryConfig): RecoveryResult {
  const notes: string[] = [];
  let path: RecoveryResult['path'];
  let rpoMin: number;
  let rpoExplanation: string;
  let steps: RecoveryStep[];
  const backupMin = c.fullBackupIntervalH * 60;

  if (c.scenario === 'node-loss' && c.replication !== 'none') {
    path = 'failover';
    rpoMin = c.replication === 'sync' ? 0 : c.asyncLagSec / 60;
    rpoExplanation =
      c.replication === 'sync'
        ? 'Synchronous replication: a commit returns only after the replica has the WAL, so nothing acknowledged is lost.'
        : `Asynchronous replication: transactions committed in the last ${c.asyncLagSec} s of lag never reached the replica.`;
    steps = [
      {
        label: 'Detect',
        minutes: c.detectionMin,
        detail: 'Health checks fail for long enough to rule out a blip.',
      },
      {
        label: 'Promote replica',
        minutes: c.promotionMin,
        detail: 'pg_ctl promote (or the failover manager) makes the replica writable.',
      },
      {
        label: 'Repoint clients',
        minutes: c.repointMin,
        detail: 'DNS TTL expires or PgBouncer is reloaded with the new primary.',
      },
    ];
    if (c.replication === 'sync')
      notes.push(
        'Synchronous commit adds a network round trip to every write and stalls writes if the replica is down, unless a second standby is configured.',
      );
  } else {
    path = 'restore';
    steps = restoreSteps(c);
    if (c.scenario === 'bad-migration') {
      rpoMin = c.walArchiving ? 0 : backupMin;
      rpoExplanation = c.walArchiving
        ? 'Point-in-time recovery restores to the moment just before the bad migration. Writes made after it must be re-applied by hand.'
        : `Without WAL archiving you can only restore the last full backup, losing up to ${c.fullBackupIntervalH} h of data.`;
      if (c.replication !== 'none') {
        notes.push(
          'Replicas do not help here: they applied the DROP TABLE a few seconds after the primary did.',
        );
      }
    } else if (c.scenario === 'region-loss') {
      rpoMin = (c.walArchiving ? c.walArchiveIntervalMin : backupMin) + c.offsiteCopyMin;
      rpoExplanation = c.walArchiving
        ? `The newest WAL that reached the off-site copy is up to ${c.walArchiveIntervalMin} min (archive_timeout) plus ${c.offsiteCopyMin} min (copy time) old.`
        : `Only the last full backup is off-site: up to ${c.fullBackupIntervalH} h plus ${c.offsiteCopyMin} min of copy time is lost.`;
      if (c.replication !== 'none')
        notes.push(
          'A replica in the same region is lost with the primary. Only off-site copies count.',
        );
    } else {
      rpoMin = c.walArchiving ? c.walArchiveIntervalMin : backupMin;
      rpoExplanation = c.walArchiving
        ? `No replica: you restore from backup and archived WAL, losing up to ${c.walArchiveIntervalMin} min (archive_timeout).`
        : `No replica and no WAL archiving: you lose everything since the last full backup, up to ${c.fullBackupIntervalH} h.`;
    }
  }

  const rtoMin = steps.reduce((a, s) => a + s.minutes, 0);
  return {
    path,
    rpoMin,
    rpoExplanation,
    rtoMin,
    steps,
    rpoPass: rpoMin <= c.targetRpoMin,
    rtoPass: rtoMin <= c.targetRtoMin,
    notes,
  };
}

export function formatMinutes(m: number): string {
  if (m === 0) return '0';
  if (m < 1) return `${Math.round(m * 60)} s`;
  if (m < 120) return `${Number(m.toFixed(1))} min`;
  return `${(m / 60).toFixed(1)} h`;
}
