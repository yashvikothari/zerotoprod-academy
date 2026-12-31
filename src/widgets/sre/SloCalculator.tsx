import { calculateSlo, type SloConfig } from '../../sim/sre/slo';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Badge } from '../../ui/Badge';
import type { WidgetProps } from '../types';
import { BarChart, Stat } from '../common/charts';
import { NumberField, Select, Slider } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_SLO_STATE, sloStateSchema } from './states';

const WINDOWS: { key: keyof SloConfig['errorPct']; label: string }[] = [
  { key: 'm5', label: 'Last 5 min' },
  { key: 'm30', label: 'Last 30 min' },
  { key: 'h1', label: 'Last 1 h' },
  { key: 'h6', label: 'Last 6 h' },
  { key: 'd3', label: 'Last 3 days' },
];

export default function SloCalculator({ onInteract }: WidgetProps) {
  const [cfg, setCfg, reset] = useWidgetState<SloConfig>('slo-calculator', sloStateSchema, DEFAULT_SLO_STATE);
  const r = calculateSlo(cfg);
  const update = (p: Partial<SloConfig>) => {
    setCfg({ ...cfg, ...p });
    onInteract();
  };
  const firing = r.alerts.filter((a) => a.firing);
  return (
    <WidgetFrame
      title="Live SLO / Error Budget & Burn-Rate Calculator"
      state={cfg}
      schema={sloStateSchema}
      onApply={(s) => update(s)}
      onReset={reset}
      liveSummary={`Budget ${r.budgetMinutes.toFixed(1)} minutes per ${cfg.windowDays} days. 1-hour burn rate ${r.burn.h1.toFixed(1)}x. ${firing.length ? `Firing: ${firing.map((a) => a.rule.severity).join(', ')}.` : 'No alerts firing.'}`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>A request-based availability SLO. Latency SLOs work the same way with "slow" instead of "failed" requests.</li>
          <li>Thresholds follow the common multi-window, multi-burn-rate pattern (14.4x, 6x, 1x). Tune them to your own windows.</li>
        </ul>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Select label="SLO" value={String(cfg.sloPct)} options={['99', '99.5', '99.9', '99.95', '99.99'].map((v) => ({ value: v, label: `${v}%` }))} onChange={(v) => update({ sloPct: Number(v) })} />
          <Select label="Window" value={String(cfg.windowDays)} options={['7', '28', '30'].map((v) => ({ value: v, label: `${v} days` }))} onChange={(v) => update({ windowDays: Number(v) })} />
          <NumberField label="Traffic" unit="req/s" value={cfg.requestsPerSecond} min={0} max={100_000} onChange={(v) => update({ requestsPerSecond: v })} />
        </div>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Allowed errors" value={`${r.allowedErrorPct.toFixed(3)}%`} />
          <Stat label="Budget (downtime)" value={`${r.budgetMinutes.toFixed(1)} min`} />
          <Stat label="Budget (requests)" value={r.budgetRequests.toLocaleString('en-US')} />
          <Stat label="Budget gone in" value={r.hoursToExhaustion === null ? 'never' : `${r.hoursToExhaustion.toFixed(1)} h`} tone={r.hoursToExhaustion !== null && r.hoursToExhaustion < 48 ? 'danger' : undefined} />
        </dl>
        <fieldset className="rounded-lg border border-border p-3">
          <legend className="px-1 text-sm font-semibold">Observed error rate (checkout)</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {WINDOWS.map((w) => (
              <Slider key={w.key} label={w.label} value={cfg.errorPct[w.key]} min={0} max={5} step={0.05} format={(v) => `${v.toFixed(2)}% (burn ${(v / r.allowedErrorPct).toFixed(1)}x)`} onChange={(v) => update({ errorPct: { ...cfg.errorPct, [w.key]: v } })} />
            ))}
            <Slider label="Budget already spent this window" value={cfg.budgetSpentPct} min={0} max={100} format={(v) => `${v}%`} onChange={(v) => update({ budgetSpentPct: v })} />
          </div>
        </fieldset>
        <BarChart
          title="Burn rate by lookback window (1x = budget lasts exactly the window)"
          valueHeader="Burn rate"
          data={WINDOWS.map((w) => ({ label: w.label, value: r.burn[w.key], highlight: r.burn[w.key] >= 6 }))}
          format={(v) => `${v.toFixed(1)}x`}
          summary={WINDOWS.map((w) => `${w.label} ${r.burn[w.key].toFixed(1)}x`).join(', ')}
        />
        <ul className="space-y-1 text-sm" aria-live="polite">
          {r.alerts.map((a) => (
            <li key={a.rule.id} className="flex flex-wrap items-center gap-2">
              <Badge tone={a.firing ? 'danger' : 'neutral'}>{a.firing ? 'FIRING' : 'ok'}</Badge>
              <span>
                {a.rule.severity === 'page' ? 'Page' : 'Ticket'}: {a.rule.label}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </WidgetFrame>
  );
}
