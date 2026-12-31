/**
 * Persisted input schemas and defaults for the Databases widgets.
 * Kept free of engine imports (types only) so the widget registry stays small in the main bundle.
 */
import { z } from 'zod';
import type { Design } from '../../sim/databases/normalization';
import type { BloatConfig } from '../../sim/databases/mvccBloat';
import type { PoolConfig } from '../../sim/databases/poolSim';
import type { RecoveryConfig } from '../../sim/databases/rpoRto';
import type { CacheConfig } from '../../sim/databases/cacheSim';
import type { BucketAction, Versioning } from '../../sim/databases/bucket';

const ATTRS = [
  'order_id',
  'order_date',
  'customer_id',
  'customer_email',
  'customer_city',
  'product_id',
  'product_name',
  'unit_price',
  'qty',
] as const;
const attr = z.enum(ATTRS);

/* 1.1 Normalization Lab */
export const normalizationStateSchema: z.ZodType<Design, z.ZodTypeDef, unknown> = z.object({
  atomic: z.boolean(),
  tables: z
    .array(
      z.object({
        name: z.string().regex(/^[a-z][a-z0-9_]{0,30}$/),
        columns: z.array(attr).max(9),
        primaryKey: z.array(attr).max(9),
      }),
    )
    .min(1)
    .max(6),
});
export const DEFAULT_NORMALIZATION_STATE: Design = {
  atomic: false,
  tables: [{ name: 'orders_sheet', columns: [...ATTRS], primaryKey: ['order_id'] }],
};

/* 1.2 Transaction Timeline */
export const transactionStateSchema = z.object({
  scenario: z.enum(['lost-update', 'atomic-update', 'for-update', 'non-repeatable', 'write-skew']),
  isolation: z.enum(['read-committed', 'repeatable-read', 'serializable']),
  step: z.number().int().min(0).max(20),
});
export type TransactionState = z.infer<typeof transactionStateSchema>;
export const DEFAULT_TRANSACTION_STATE: TransactionState = {
  scenario: 'lost-update',
  isolation: 'read-committed',
  step: 0,
};

/* 1.4 Bloat Simulator */
export const bloatStateSchema: z.ZodType<BloatConfig, z.ZodTypeDef, unknown> = z.object({
  liveRows: z.number().int().min(1000).max(10_000_000),
  updatesPerTick: z.number().int().min(0).max(100_000),
  threshold: z.number().int().min(0).max(1_000_000),
  scaleFactor: z.number().min(0).max(1),
  naptimeTicks: z.number().int().min(1).max(60),
  longTx: z
    .object({ start: z.number().int().min(0).max(500), end: z.number().int().min(0).max(500) })
    .nullable(),
  ticks: z.number().int().min(10).max(500),
  rowBytes: z.number().int().min(20).max(10_000),
});
export const DEFAULT_BLOAT_STATE: BloatConfig = {
  liveRows: 100_000,
  updatesPerTick: 2_000,
  threshold: 50,
  scaleFactor: 0.2,
  naptimeTicks: 1,
  longTx: { start: 30, end: 90 },
  ticks: 120,
  rowBytes: 200,
};

/* 1.5 Pool Simulator */
export const poolStateSchema: z.ZodType<PoolConfig, z.ZodTypeDef, unknown> = z.object({
  appReplicas: z.number().int().min(1).max(100),
  poolPerReplica: z.number().int().min(1).max(100),
  rps: z.number().min(0).max(50_000),
  queryMs: z.number().min(1).max(5_000),
  maxConnections: z.number().int().min(10).max(5_000),
  reserved: z.number().int().min(0).max(20),
  pgbouncer: z.boolean(),
  poolMode: z.enum(['session', 'transaction']),
  defaultPoolSize: z.number().int().min(1).max(1_000),
  waitTimeoutMs: z.number().int().min(10).max(60_000),
});
export const DEFAULT_POOL_STATE: PoolConfig = {
  appReplicas: 12,
  poolPerReplica: 10,
  rps: 800,
  queryMs: 15,
  maxConnections: 100,
  reserved: 3,
  pgbouncer: false,
  poolMode: 'transaction',
  defaultPoolSize: 20,
  waitTimeoutMs: 1000,
};

/* 1.6 RPO/RTO Calculator */
const nonNeg = (max: number) => z.number().min(0).max(max);
export const recoveryStateSchema: z.ZodType<RecoveryConfig, z.ZodTypeDef, unknown> = z.object({
  scenario: z.enum(['node-loss', 'bad-migration', 'region-loss']),
  dbSizeGb: z.number().min(1).max(100_000),
  fullBackupIntervalH: z
    .number()
    .min(1)
    .max(24 * 31),
  walArchiving: z.boolean(),
  walArchiveIntervalMin: z.number().min(0.1).max(1_440),
  replication: z.enum(['none', 'async', 'sync']),
  asyncLagSec: nonNeg(86_400),
  detectionMin: nonNeg(1_440),
  promotionMin: nonNeg(1_440),
  repointMin: nonNeg(1_440),
  provisionMin: nonNeg(1_440),
  restoreGbPerMin: z.number().min(0.01).max(1_000),
  walGbPerHour: nonNeg(10_000),
  walReplayGbPerMin: z.number().min(0.01).max(1_000),
  verifyMin: nonNeg(1_440),
  offsiteCopyMin: nonNeg(1_440),
  targetRpoMin: nonNeg(100_000),
  targetRtoMin: nonNeg(100_000),
});
export const DEFAULT_RECOVERY_STATE: RecoveryConfig = {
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

/* 1.7 Bucket Lab: persisted as the list of actions, replayed on load. */
const bucketAction: z.ZodType<BucketAction, z.ZodTypeDef, unknown> = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('put'),
    key: z.string().max(80),
    sizeMb: z.number().min(0).max(10_000),
  }),
  z.object({ type: z.literal('delete'), key: z.string().max(80) }),
  z.object({
    type: z.literal('delete-version'),
    key: z.string().max(80),
    versionId: z.string().max(20),
  }),
  z.object({ type: z.literal('restore'), key: z.string().max(80), versionId: z.string().max(20) }),
  z.object({ type: z.literal('get'), key: z.string().max(80) }),
  z.object({
    type: z.literal('set-versioning'),
    versioning: z.enum(['unversioned', 'enabled', 'suspended']),
  }),
  z.object({
    type: z.literal('set-rules'),
    rules: z.object({
      expireNoncurrentDays: z.number().int().min(1).max(3650).nullable(),
      coldAfterDays: z.number().int().min(1).max(3650).nullable(),
    }),
  }),
  z.object({ type: z.literal('advance'), days: z.number().int().min(1).max(3650) }),
]);
export interface BucketWidgetState {
  initial: Versioning;
  actions: BucketAction[];
}
export const bucketStateSchema: z.ZodType<BucketWidgetState, z.ZodTypeDef, unknown> = z.object({
  initial: z.enum(['unversioned', 'enabled', 'suspended']),
  actions: z.array(bucketAction).max(200),
});
export const DEFAULT_BUCKET_STATE: BucketWidgetState = { initial: 'unversioned', actions: [] };

/* 1.8 Cache Simulator */
export const cacheStateSchema: z.ZodType<CacheConfig, z.ZodTypeDef, unknown> = z.object({
  keyspace: z.number().int().min(10).max(100_000),
  zipfS: z.number().min(0).max(3),
  rps: z.number().int().min(1).max(5_000),
  writeRatio: z.number().min(0).max(1),
  ttlSec: z.number().min(0).max(86_400),
  jitterPct: z.number().min(0).max(100),
  maxKeys: z.number().int().min(1).max(100_000),
  policy: z.enum(['allkeys-lru', 'allkeys-lfu', 'volatile-ttl', 'noeviction']),
  dbLatencyMs: z.number().min(1).max(10_000),
  hotKeyDbLatencyMs: z.number().min(1).max(10_000),
  cacheLatencyMs: z.number().min(0).max(1_000),
  warmStart: z.boolean(),
  protection: z.enum(['none', 'lock', 'early-refresh']),
  ticks: z.number().int().min(10).max(600),
  seed: z.number().int().min(0).max(1_000_000),
});
export const DEFAULT_CACHE_STATE: CacheConfig = {
  keyspace: 2_000,
  zipfS: 1.0,
  rps: 400,
  writeRatio: 0.02,
  ttlSec: 30,
  jitterPct: 0,
  maxKeys: 300,
  policy: 'allkeys-lru',
  dbLatencyMs: 40,
  hotKeyDbLatencyMs: 500,
  cacheLatencyMs: 1,
  warmStart: true,
  protection: 'none',
  ticks: 90,
  seed: 7,
};
