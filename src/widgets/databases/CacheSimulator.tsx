import { useMemo } from 'react';
import { simulateCache, type CacheConfig } from '../../sim/databases/cacheSim';
import { useWidgetState } from '../../hooks/useWidgetState';
import type { WidgetProps } from '../types';
import { LineChart, Stat } from '../common/charts';
import { Checkbox, Segmented, Select, Slider } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import { cacheStateSchema, DEFAULT_CACHE_STATE } from './states';

export default function CacheSimulator({ onInteract }: WidgetProps) {
  const [cfg, setCfg, reset] = useWidgetState<CacheConfig>(
    'cache-simulator',
    cacheStateSchema,
    DEFAULT_CACHE_STATE,
  );
  const r = useMemo(() => simulateCache(cfg), [cfg]);
  const update = (patch: Partial<CacheConfig>) => {
    setCfg({ ...cfg, ...patch });
    onInteract();
  };
  const x = r.ticks.map((t) => t.tick);
  const expiryMarkers =
    cfg.ttlSec > 0
      ? Array.from({ length: Math.floor(cfg.ticks / cfg.ttlSec) }, (_, i) => ({
          x: (i + 1) * cfg.ttlSec,
          label: 'TTL',
        })).slice(0, 6)
      : [];

  return (
    <WidgetFrame
      title="Redis Cache Simulator"
      state={cfg}
      schema={cacheStateSchema}
      onApply={(s) => update(s)}
      onReset={reset}
      liveSummary={`Hit ratio ${(r.overallHitRatio * 100).toFixed(1)}%, peak ${r.peakDbQps} database queries per second, up to ${r.peakHotKeyDbQueries} homepage rebuild queries in one second, ${r.totalEvictions} evictions, ${r.totalRejected} rejected writes.`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Requests follow a Zipf popularity curve: a few keys are very hot. Key 0 is the homepage
            list, an expensive 500 ms query by default.
          </li>
          <li>
            LRU and LFU are exact here. Redis samples a few keys per eviction, so real eviction is
            approximate. Memory is counted in keys, not bytes.
          </li>
          <li>
            The database has a fixed latency. A real database slows down under a stampede, which
            makes it worse.
          </li>
        </ul>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Slider
            label="Requests per second"
            value={cfg.rps}
            min={50}
            max={2000}
            step={50}
            format={String}
            onChange={(v) => update({ rps: v })}
          />
          <Slider
            label="Key popularity skew (Zipf s)"
            value={cfg.zipfS}
            min={0}
            max={1.5}
            step={0.1}
            format={(v) => (v === 0 ? '0 (uniform)' : v.toFixed(1))}
            onChange={(v) => update({ zipfS: v })}
          />
          <Slider
            label="maxmemory (keys that fit)"
            value={cfg.maxKeys}
            min={50}
            max={2000}
            step={50}
            format={(v) => `${v} of ${cfg.keyspace} keys`}
            onChange={(v) => update({ maxKeys: v })}
          />
          <Slider
            label="TTL"
            value={cfg.ttlSec}
            min={0}
            max={60}
            step={5}
            format={(v) => (v === 0 ? 'no expiry' : `${v} s`)}
            onChange={(v) => update({ ttlSec: v })}
          />
          <Slider
            label="TTL jitter"
            value={cfg.jitterPct}
            min={0}
            max={50}
            step={5}
            format={(v) => `±${v}%`}
            onChange={(v) => update({ jitterPct: v })}
          />
          <Select
            label="maxmemory-policy"
            value={cfg.policy}
            options={[
              { value: 'allkeys-lru', label: 'allkeys-lru (least recently used)' },
              { value: 'allkeys-lfu', label: 'allkeys-lfu (least frequently used)' },
              { value: 'volatile-ttl', label: 'volatile-ttl (soonest expiry, TTL keys only)' },
              { value: 'noeviction', label: 'noeviction (reject writes when full)' },
            ]}
            onChange={(policy) => update({ policy })}
          />
          <Segmented
            label="Stampede protection"
            value={cfg.protection}
            options={[
              { value: 'none', label: 'None' },
              { value: 'lock', label: 'Single-flight lock' },
              { value: 'early-refresh', label: 'Early refresh' },
            ]}
            onChange={(protection) => update({ protection })}
          />
          <Checkbox
            label="Cache pre-warmed at deploy (same TTL for every key)"
            checked={cfg.warmStart}
            onChange={(warmStart) => update({ warmStart })}
          />
        </div>

        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat
            label="Hit ratio"
            value={`${(r.overallHitRatio * 100).toFixed(1)}%`}
            tone={
              r.overallHitRatio > 0.8 ? 'success' : r.overallHitRatio < 0.5 ? 'danger' : undefined
            }
          />
          <Stat label="Peak DB queries/s" value={r.peakDbQps} />
          <Stat
            label="Homepage rebuild queries in 1 s (peak)"
            value={r.peakHotKeyDbQueries}
            tone={r.peakHotKeyDbQueries > 3 ? 'danger' : 'success'}
          />
          <Stat
            label="Rejected writes (OOM)"
            value={r.totalRejected}
            tone={r.totalRejected ? 'danger' : undefined}
          />
        </dl>

        <LineChart
          title="Cache hit ratio over time"
          x={x}
          xLabel="second"
          yLabel="hit ratio (%)"
          yMax={100}
          format={(v) => `${Math.round(v)}%`}
          series={[
            {
              name: 'Hit ratio',
              values: r.ticks.map((t) => t.hitRatio * 100),
              color: 'var(--success)',
              area: true,
            },
          ]}
          markers={expiryMarkers}
          summary={`Hit ratio averages ${(r.overallHitRatio * 100).toFixed(1)}% over ${cfg.ticks} seconds.`}
          tableEvery={10}
        />
        <LineChart
          title="Database load"
          x={x}
          xLabel="second"
          yLabel="queries per second"
          format={(v) => String(Math.round(v))}
          series={[
            {
              name: 'All DB queries',
              values: r.ticks.map((t) => t.dbQueries),
              color: 'var(--accent)',
            },
            {
              name: 'Homepage key rebuilds',
              values: r.ticks.map((t) => t.hotKeyDbQueries),
              color: 'var(--danger)',
            },
            { name: 'Evictions', values: r.ticks.map((t) => t.evictions), color: 'var(--warning)' },
          ]}
          markers={expiryMarkers}
          summary={`Database queries peak at ${r.peakDbQps} per second. Up to ${r.peakHotKeyDbQueries} requests rebuild the homepage key in the same second.`}
          tableEvery={10}
        />
      </div>
    </WidgetFrame>
  );
}
