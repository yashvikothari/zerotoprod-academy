import { useMemo } from 'react';
import { ScrollArea } from '../../ui/ScrollArea';
import {
  compareStrategies,
  RELEASE_EFFECT,
  simulateRollout,
  type RolloutConfig,
  type Strategy,
} from '../../sim/devops/rollout';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import type { WidgetProps } from '../types';
import { LineChart, Stat } from '../common/charts';
import { NumberField, Segmented, Select, Slider } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_ROLLOUT_STATE, rolloutStateSchema } from './states';

const STRATEGY_LABEL: Record<Strategy, string> = {
  canary: 'Canary',
  'blue-green': 'Blue-green',
  'big-bang': 'Big-bang (replace all)',
};
const STEP_PRESETS: Record<string, number[]> = {
  '5,25,50,100': [5, 25, 50, 100],
  '1,10,50,100': [1, 10, 50, 100],
  '20,100': [20, 100],
  '50,100': [50, 100],
};

export default function RolloutSimulator({ onInteract }: WidgetProps) {
  const [cfg, setCfg, reset] = useWidgetState<RolloutConfig>(
    'rollout-simulator',
    rolloutStateSchema,
    DEFAULT_ROLLOUT_STATE,
  );
  const r = useMemo(() => simulateRollout(cfg), [cfg]);
  const cmp = useMemo(() => compareStrategies(cfg), [cfg]);
  const update = (patch: Partial<RolloutConfig>) => {
    setCfg({ ...cfg, ...patch });
    onInteract();
  };
  const x = r.ticks.map((t) => t.tick);
  const stepsKey =
    Object.keys(STEP_PRESETS).find((k) => STEP_PRESETS[k]?.join(',') === cfg.steps.join(',')) ??
    '5,25,50,100';

  return (
    <WidgetFrame
      title="Rollout Simulator"
      state={cfg}
      schema={rolloutStateSchema}
      onApply={(s) => update(s)}
      onReset={reset}
      liveSummary={`${STRATEGY_LABEL[cfg.strategy]}: ${r.outcome}. ${r.affectedRequests.toLocaleString('en-US')} requests hit the broken version, ${r.extraFailedRequests.toLocaleString('en-US')} extra failures.`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Error counts are sampled from a binomial distribution with a fixed seed, so small
            canaries are noisy, just like real ones.
          </li>
          <li>
            The analysis looks only at the new version&apos;s error rate and p95 latency. Real
            analysis also compares against the stable version and business metrics.
          </li>
          <li>
            Users are not sticky to a version here. In practice you often pin a user to one version
            for a consistent experience.
          </li>
        </ul>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Segmented
            label="Strategy"
            value={cfg.strategy}
            options={(Object.keys(STRATEGY_LABEL) as Strategy[]).map((s) => ({
              value: s,
              label: STRATEGY_LABEL[s],
            }))}
            onChange={(strategy) => update({ strategy })}
          />
          <Segmented
            label="The new payments-svc release is"
            value={cfg.release}
            options={[
              { value: 'good', label: 'Good' },
              { value: 'bad', label: 'Bad (errors)' },
              { value: 'slow', label: 'Slow' },
            ]}
            onChange={(release) => update({ release })}
          />
          {cfg.strategy === 'canary' && (
            <Select
              label="Canary steps (% of traffic)"
              value={stepsKey}
              options={Object.keys(STEP_PRESETS).map((k) => ({
                value: k,
                label: k.split(',').join('% → ') + '%',
              }))}
              onChange={(k) => update({ steps: STEP_PRESETS[k] ?? [5, 25, 50, 100] })}
            />
          )}
          <Slider
            label="Pause at each step"
            value={cfg.pauseTicks}
            min={1}
            max={10}
            format={(v) => `${v} min`}
            onChange={(v) => update({ pauseTicks: v })}
          />
          <NumberField
            label="Max error rate"
            unit="%"
            value={cfg.maxErrorRatePct}
            min={0.1}
            max={50}
            step={0.5}
            onChange={(v) => update({ maxErrorRatePct: v })}
          />
          <NumberField
            label="Max p95 latency"
            unit="ms"
            value={cfg.maxP95Ms}
            min={50}
            max={10_000}
            step={10}
            onChange={(v) => update({ maxP95Ms: v })}
          />
          <Slider
            label="Failed checks before rollback"
            value={cfg.failureLimit}
            min={1}
            max={5}
            format={String}
            onChange={(v) => update({ failureLimit: v })}
          />
          <Slider
            label="Traffic"
            value={cfg.rps}
            min={5}
            max={500}
            step={5}
            format={(v) => `${v} req/s`}
            onChange={(v) => update({ rps: v })}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-muted">
            {RELEASE_EFFECT[cfg.release].label}. Baseline: 0.4% errors, p95 180 ms.
          </p>
          <Button size="sm" onClick={() => update({ seed: (cfg.seed + 1) % 1_000_000 })}>
            New random traffic (run #{cfg.seed})
          </Button>
        </div>

        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat
            label="Outcome"
            value={r.outcome}
            tone={
              r.outcome === 'promoted'
                ? cfg.release === 'good'
                  ? 'success'
                  : 'danger'
                : r.outcome === 'rolled-back'
                  ? cfg.release === 'good'
                    ? 'warning'
                    : 'success'
                  : undefined
            }
          />
          <Stat
            label="Requests on a broken version"
            value={r.affectedRequests.toLocaleString('en-US')}
            tone={r.affectedRequests > 0 ? 'warning' : undefined}
          />
          <Stat
            label="Extra failed requests"
            value={r.extraFailedRequests.toLocaleString('en-US')}
            tone={r.extraFailedRequests > 100 ? 'danger' : undefined}
          />
          <Stat label="Extra capacity needed" value={`${r.peakExtraCapacityPct}%`} />
        </dl>

        <LineChart
          title="Traffic weight and error rate of the new version"
          x={x}
          xLabel="minute"
          yLabel="percent"
          yMax={100}
          format={(v) => `${Math.round(v)}%`}
          series={[
            {
              name: 'Traffic to new version',
              values: r.ticks.map((t) => t.weight),
              color: 'var(--accent)',
              area: true,
            },
            {
              name: 'New version error rate x10',
              values: r.ticks.map((t) => Math.min(100, (t.newErrorRatePct ?? 0) * 10)),
              color: 'var(--danger)',
            },
          ]}
          thresholds={[
            { value: cfg.maxErrorRatePct * 10, label: `error limit ${cfg.maxErrorRatePct}% (x10)` },
          ]}
          markers={r.ticks
            .filter((t) => t.decision && t.phase !== 'progressing')
            .map((t) => ({ x: t.tick, label: t.phase }))}
          summary={r.log.join(' ') || 'No decision yet.'}
          tableEvery={2}
        />
        <LineChart
          title="p95 latency of the new version"
          x={x}
          xLabel="minute"
          yLabel="milliseconds"
          format={(v) => `${Math.round(v)}`}
          series={[
            {
              name: 'p95 (ms)',
              values: r.ticks.map((t) => t.newP95Ms ?? 0),
              color: 'var(--warning)',
            },
          ]}
          thresholds={[{ value: cfg.maxP95Ms, label: `limit ${cfg.maxP95Ms} ms` }]}
          summary={`p95 limit is ${cfg.maxP95Ms} ms.`}
          tableEvery={2}
        />

        <div>
          <p className="mb-1 text-sm font-semibold">Decision log</p>
          <ol className="space-y-1 text-sm">
            {r.log.map((l) => (
              <li key={l} className="rounded bg-surface-2 px-2 py-1">
                {l}
              </li>
            ))}
            {r.log.length === 0 && <li className="text-muted">No decisions yet.</li>}
          </ol>
        </div>

        <ScrollArea label="Strategy comparison">
          <table className="w-full text-left text-sm">
            <caption className="mb-1 text-left font-semibold">
              Same release, three strategies
            </caption>
            <thead className="bg-surface-2">
              <tr>
                <th scope="col" className="px-2 py-1">
                  Strategy
                </th>
                <th scope="col" className="px-2 py-1">
                  Outcome
                </th>
                <th scope="col" className="px-2 py-1">
                  Requests on broken version
                </th>
                <th scope="col" className="px-2 py-1">
                  Extra failures
                </th>
                <th scope="col" className="px-2 py-1">
                  Extra capacity
                </th>
              </tr>
            </thead>
            <tbody>
              {(Object.keys(cmp) as Strategy[]).map((k) => (
                <tr key={k} className="border-t border-border">
                  <th scope="row" className="px-2 py-1 font-medium">
                    {STRATEGY_LABEL[k]}
                    {k === cfg.strategy && (
                      <Badge className="ml-2" tone="accent">
                        selected
                      </Badge>
                    )}
                  </th>
                  <td className="px-2 py-1">{cmp[k].outcome}</td>
                  <td className="px-2 py-1 font-mono">
                    {cmp[k].affectedRequests.toLocaleString('en-US')}
                  </td>
                  <td className="px-2 py-1 font-mono">
                    {cmp[k].extraFailedRequests.toLocaleString('en-US')}
                  </td>
                  <td className="px-2 py-1 font-mono">{cmp[k].peakExtraCapacityPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollArea>
      </div>
    </WidgetFrame>
  );
}
