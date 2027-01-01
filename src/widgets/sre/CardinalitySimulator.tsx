import { AlertTriangle } from 'lucide-react';
import { simulateCardinality, type CardinalityConfig } from '../../sim/sre/cardinality';
import { useWidgetState } from '../../hooks/useWidgetState';
import type { WidgetProps } from '../types';
import { Stat } from '../common/charts';
import { Checkbox, NumberField, Select } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import { cardinalityStateSchema, DEFAULT_CARDINALITY_STATE } from './states';

const big = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} B` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)} k` : String(Math.round(n)));

export default function CardinalitySimulator({ onInteract }: WidgetProps) {
  const [cfg, setCfg, reset] = useWidgetState<CardinalityConfig>('cardinality-simulator', cardinalityStateSchema, DEFAULT_CARDINALITY_STATE);
  const r = simulateCardinality(cfg);
  const update = (p: Partial<CardinalityConfig>) => {
    setCfg({ ...cfg, ...p });
    onInteract();
  };
  return (
    <WidgetFrame
      title="Cardinality & TSDB Retention Cost Simulator"
      state={cfg}
      schema={cardinalityStateSchema}
      onApply={(s) => update(s)}
      onReset={reset}
      liveSummary={`${big(r.totalSeries)} series, ${r.gbPerDay.toFixed(2)} GB per day, ${r.effectiveRetentionDays.toFixed(1)} days kept (limited by ${r.limitedBy}).`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>Assumes every label combination is active. In practice not all combinations occur, but unbounded labels still grow without limit.</li>
          <li>About 1.5 bytes per compressed sample is a typical figure for Prometheus-style storage; index and memory overhead are not included.</li>
        </ul>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <fieldset className="rounded-lg border border-border p-3">
            <legend className="px-1 text-sm font-semibold">Labels on each http_* metric</legend>
            {cfg.labels.map((l, i) => (
              <Checkbox key={l.name} label={`${l.name} (${l.values.toLocaleString('en-US')} values)`} checked={l.on} onChange={(on) => update({ labels: cfg.labels.map((x, j) => (j === i ? { ...x, on } : x)) })} />
            ))}
          </fieldset>
          <div className="space-y-3">
            <NumberField label="Metrics" value={cfg.metrics} min={1} max={10_000} onChange={(v) => update({ metrics: v })} />
            <Select label="Scrape interval" value={String(cfg.scrapeIntervalSec)} options={['5', '15', '30', '60'].map((v) => ({ value: v, label: `${v} s` }))} onChange={(v) => update({ scrapeIntervalSec: Number(v) })} />
            <NumberField label="Retention time" unit="days" value={cfg.retentionDays} min={1} max={3650} onChange={(v) => update({ retentionDays: v })} />
            <NumberField label="Retention size cap" unit="GB" value={cfg.sizeCapGb} min={1} max={100_000} onChange={(v) => update({ sizeCapGb: v })} />
          </div>
        </div>
        <p className="rounded-lg bg-surface-2 p-2 font-mono text-xs break-words">
          series = metrics x {cfg.labels.filter((l) => l.on).map((l) => `${l.name}(${l.values})`).join(' x ') || '1'} = {r.totalSeries.toLocaleString('en-US')}
        </p>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-live="polite">
          <Stat label="Active series" value={big(r.totalSeries)} tone={r.totalSeries > 1e6 ? 'danger' : undefined} />
          <Stat label="Storage per day" value={`${r.gbPerDay.toFixed(2)} GB`} />
          <Stat label="History actually kept" value={`${r.effectiveRetentionDays.toFixed(1)} days`} tone={r.limitedBy === 'size' ? 'warning' : 'success'} />
          <Stat label="Storage cost / month (illustrative)" value={`$${r.monthlyCost.toFixed(2)}`} />
        </dl>
        <p className="text-sm">
          Retention ends at whichever limit comes first. Here it is the <strong>{r.limitedBy}</strong> limit{r.limitedBy === 'size' ? `: you asked for ${cfg.retentionDays} days but only get ${r.effectiveRetentionDays.toFixed(1)}.` : '.'}
        </p>
        {r.warning && (
          <p role="alert" className="flex gap-2 rounded-lg border border-danger p-2 text-sm">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
            {r.warning}
          </p>
        )}
      </div>
    </WidgetFrame>
  );
}
