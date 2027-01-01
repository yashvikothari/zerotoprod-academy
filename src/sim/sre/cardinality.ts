/**
 * Metrics cardinality and TSDB retention simulator. Every unique combination of label values is
 * its own time series. Storage ≈ series × samples per day × bytes per sample (compressed, ~1.5 B).
 * Retention ends at whichever limit is hit first: time or size.
 */
export interface Label {
  name: string;
  values: number;
  on: boolean;
}

export interface CardinalityConfig {
  metrics: number;
  labels: Label[];
  scrapeIntervalSec: number;
  retentionDays: number;
  sizeCapGb: number;
  bytesPerSample: number;
  pricePerGbMonth: number;
}

export const DEFAULT_CARDINALITY: CardinalityConfig = {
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

export interface CardinalityResult {
  seriesPerMetric: number;
  totalSeries: number;
  samplesPerDay: number;
  gbPerDay: number;
  /** Days of history actually kept. */
  effectiveRetentionDays: number;
  limitedBy: 'time' | 'size';
  storedGb: number;
  monthlyCost: number;
  warning: string | null;
}

export function simulateCardinality(c: CardinalityConfig): CardinalityResult {
  const seriesPerMetric = c.labels.filter((l) => l.on).reduce((a, l) => a * Math.max(1, l.values), 1);
  const totalSeries = seriesPerMetric * c.metrics;
  const samplesPerDay = totalSeries * (86_400 / Math.max(1, c.scrapeIntervalSec));
  const gbPerDay = (samplesPerDay * c.bytesPerSample) / 1e9;
  const daysBySize = gbPerDay > 0 ? c.sizeCapGb / gbPerDay : Infinity;
  const limitedBy = daysBySize < c.retentionDays ? 'size' : 'time';
  const effectiveRetentionDays = Math.min(c.retentionDays, daysBySize);
  const storedGb = gbPerDay * effectiveRetentionDays;
  const unbounded = c.labels.find((l) => l.on && l.values > 1000);
  return {
    seriesPerMetric,
    totalSeries,
    samplesPerDay,
    gbPerDay,
    effectiveRetentionDays,
    limitedBy,
    storedGb,
    monthlyCost: storedGb * c.pricePerGbMonth,
    warning: unbounded
      ? `${unbounded.name} has ${unbounded.values.toLocaleString('en-US')} values. Unbounded labels (user ids, request ids, emails) belong in logs or traces, not metric labels.`
      : totalSeries > 1_000_000
        ? 'Over a million active series: queries and memory use on the TSDB will suffer.'
        : null,
  };
}
