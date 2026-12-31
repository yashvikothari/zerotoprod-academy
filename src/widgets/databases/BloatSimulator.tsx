import { useMemo, useRef, useState } from 'react';
import { simulateBloat, vacuumTriggerAt, type BloatConfig } from '../../sim/databases/mvccBloat';
import { useWidgetState } from '../../hooks/useWidgetState';
import type { WidgetProps } from '../types';
import { LineChart, Stat } from '../common/charts';
import { Checkbox, Slider } from '../common/fields';
import { StepControls, useStepper } from '../common/StepControls';
import { WidgetFrame } from '../common/WidgetFrame';
import { bloatStateSchema, DEFAULT_BLOAT_STATE } from './states';

const fmtK = (v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(Math.round(v)));

export default function BloatSimulator({ onInteract }: WidgetProps) {
  const [cfg, setCfg, reset] = useWidgetState<BloatConfig>(
    'bloat-simulator',
    bloatStateSchema,
    DEFAULT_BLOAT_STATE,
  );
  const result = useMemo(() => simulateBloat(cfg), [cfg]);
  const [cursor, setCursor] = useState(cfg.ticks);
  const shown = Math.min(cursor, result.ticks.length);
  const cursorRef = useRef(shown);
  cursorRef.current = shown;
  const stepper = useStepper(() => {
    const next = Math.min(result.ticks.length, cursorRef.current + 1);
    setCursor(next);
    return next < result.ticks.length;
  }, 150);

  const update = (patch: Partial<BloatConfig>) => {
    setCfg({ ...cfg, ...patch });
    onInteract();
  };
  const visible = result.ticks.slice(0, shown);
  const last = visible[visible.length - 1];
  const vacuumMarkers = visible
    .filter((t) => t.vacuum)
    .map((t) => ({ x: t.tick, label: t.vacuum?.removed ? 'vacuum' : 'blocked' }))
    .filter((_, i, arr) => arr.length < 12 || i % Math.ceil(arr.length / 12) === 0);
  const long = cfg.longTx;

  return (
    <WidgetFrame
      title="MVCC Bloat Simulator"
      state={cfg}
      schema={bloatStateSchema}
      onApply={(s) => update(s)}
      onReset={reset}
      liveSummary={`After ${shown} minutes: ${last ? `${fmtK(last.dead)} dead row versions, table ${last.sizeMb.toFixed(1)} MB, ${last.bloatPct.toFixed(0)}% bloat` : 'no data'}. Vacuum ran ${result.vacuumRuns} times, ${result.blockedRuns} of them removed nothing.`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Every update rewrites the whole row. Real PostgreSQL can sometimes do HOT updates that
            avoid index bloat, and pages fill unevenly.
          </li>
          <li>
            Vacuum finishes within one minute and the table file never shrinks, as with plain
            VACUUM. VACUUM FULL or pg_repack would rewrite it.
          </li>
          <li>
            Only one long-running transaction is modelled. Replication slots and standby feedback
            can hold back the horizon the same way.
          </li>
        </ul>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Slider
            label="Updates per minute"
            value={cfg.updatesPerTick}
            min={0}
            max={10_000}
            step={250}
            format={(v) => v.toLocaleString('en-US')}
            onChange={(v) => update({ updatesPerTick: v })}
          />
          <Slider
            label="autovacuum_vacuum_scale_factor"
            value={cfg.scaleFactor}
            min={0}
            max={0.5}
            step={0.01}
            format={(v) => v.toFixed(2)}
            hint={`Vacuum starts when dead rows exceed ${cfg.threshold} + ${cfg.scaleFactor.toFixed(2)} x live rows = ${vacuumTriggerAt(cfg).toLocaleString('en-US')}.`}
            onChange={(v) => update({ scaleFactor: v })}
          />
          <Slider
            label="autovacuum_vacuum_threshold"
            value={cfg.threshold}
            min={0}
            max={10_000}
            step={50}
            format={(v) => v.toLocaleString('en-US')}
            onChange={(v) => update({ threshold: v })}
          />
          <div className="space-y-2">
            <Checkbox
              label="A transaction is left open (idle in transaction)"
              description="For example a report or a console session that ran BEGIN and never committed."
              checked={!!long}
              onChange={(on) => update({ longTx: on ? { start: 30, end: 90 } : null })}
            />
            {long && (
              <Slider
                label="Open from minute 30 until"
                value={long.end}
                min={31}
                max={cfg.ticks}
                step={1}
                format={(v) => `minute ${v}`}
                onChange={(v) => update({ longTx: { start: long.start, end: v } })}
              />
            )}
          </div>
        </div>

        <StepControls
          stepper={stepper}
          atEnd={shown >= result.ticks.length}
          onStep={() => setCursor((c) => Math.min(result.ticks.length, c + 1))}
          onReset={() => setCursor(0)}
        />

        <LineChart
          title="Row versions in the carts table"
          x={visible.map((t) => t.tick)}
          xLabel="minute"
          yLabel="row versions"
          format={fmtK}
          yMax={Math.max(...result.ticks.map((t) => t.size)) * 1.05}
          series={[
            { name: 'Live rows', values: visible.map((t) => t.live), color: 'var(--success)' },
            {
              name: 'Dead versions',
              values: visible.map((t) => t.dead),
              color: 'var(--danger)',
              area: true,
            },
            {
              name: 'Free (reusable) space',
              values: visible.map((t) => t.free),
              color: 'var(--accent)',
            },
            { name: 'Table size', values: visible.map((t) => t.size), color: 'var(--warning)' },
          ]}
          markers={[
            ...(long && shown >= long.start ? [{ x: long.start, label: 'BEGIN (left open)' }] : []),
            ...(long && shown >= long.end ? [{ x: long.end, label: 'COMMIT' }] : []),
            ...vacuumMarkers,
          ]}
          summary={`Dead versions peak at ${fmtK(result.peakDead)}. The table grows from ${result.startSizeMb.toFixed(1)} MB to ${result.finalSizeMb.toFixed(1)} MB.`}
          tableEvery={10}
        />

        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat
            label="Dead versions now"
            value={fmtK(last?.dead ?? 0)}
            tone={(last?.dead ?? 0) > vacuumTriggerAt(cfg) * 2 ? 'danger' : undefined}
          />
          <Stat
            label="Table size"
            value={`${(last?.sizeMb ?? result.startSizeMb).toFixed(1)} MB`}
          />
          <Stat
            label="Bloat"
            value={`${(last?.bloatPct ?? 0).toFixed(0)}%`}
            tone={(last?.bloatPct ?? 0) > 50 ? 'danger' : undefined}
          />
          <Stat
            label="Vacuum runs that removed nothing"
            value={`${result.blockedRuns} of ${result.vacuumRuns}`}
            tone={result.blockedRuns ? 'warning' : undefined}
          />
        </dl>
        {long && result.blockedRuns > 0 && (
          <p className="rounded-lg border-l-4 border-warning bg-surface-2 p-2 text-sm">
            From minute {long.start} to {long.end}, autovacuum ran but could not remove versions the
            open transaction might still read. The table kept growing, and that space stays
            allocated after the transaction ends.
          </p>
        )}
      </div>
    </WidgetFrame>
  );
}
