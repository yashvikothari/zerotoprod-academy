import { z } from 'zod';
import type { SloConfig } from '../../sim/sre/slo';
import type { CardinalityConfig } from '../../sim/sre/cardinality';

const pct = z.number().min(0).max(100);
export const sloStateSchema: z.ZodType<SloConfig, z.ZodTypeDef, unknown> = z.object({
  sloPct: z.number().min(90).max(99.999),
  windowDays: z.number().int().min(1).max(90),
  requestsPerSecond: z.number().min(0).max(100_000),
  errorPct: z.object({ m5: pct, h1: pct, m30: pct, h6: pct, d3: pct }),
  budgetSpentPct: pct,
});
export const DEFAULT_SLO_STATE: SloConfig = {
  sloPct: 99.9,
  windowDays: 30,
  requestsPerSecond: 120,
  errorPct: { m5: 2.1, h1: 1.8, m30: 0.4, h6: 0.35, d3: 0.12 },
  budgetSpentPct: 35,
};

export const cardinalityStateSchema: z.ZodType<CardinalityConfig, z.ZodTypeDef, unknown> = z.object({
  metrics: z.number().int().min(1).max(10_000),
  labels: z.array(z.object({ name: z.string().max(30), values: z.number().int().min(1).max(10_000_000), on: z.boolean() })).max(10),
  scrapeIntervalSec: z.number().int().min(1).max(300),
  retentionDays: z.number().int().min(1).max(3650),
  sizeCapGb: z.number().min(1).max(100_000),
  bytesPerSample: z.number().min(0.1).max(16),
  pricePerGbMonth: z.number().min(0).max(10),
});
export const DEFAULT_CARDINALITY_STATE: CardinalityConfig = {
  metrics: 40,
  labels: [
    { name: 'service', values: 12, on: true },
    { name: 'method', values: 5, on: true },
    { name: 'status_code', values: 8, on: true },
    { name: 'route', values: 30, on: false },
    { name: 'pod', values: 60, on: false },
    { name: 'user_id', values: 50_000, on: false },
  ],
  scrapeIntervalSec: 15,
  retentionDays: 30,
  sizeCapGb: 200,
  bytesPerSample: 1.5,
  pricePerGbMonth: 0.1,
};

export const postmortemStateSchema = z.object({
  flagged: z.record(z.string().max(5), z.boolean()),
  factors: z.array(z.string().max(30)).max(10),
  actions: z.array(z.object({ id: z.string().max(30), owner: z.string().max(40), due: z.string().max(10) })).max(10),
});
export type PostmortemState = z.infer<typeof postmortemStateSchema>;
export const DEFAULT_POSTMORTEM_STATE: PostmortemState = { flagged: {}, factors: [], actions: [] };
