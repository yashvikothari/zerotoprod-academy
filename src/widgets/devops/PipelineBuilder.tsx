import { useMemo, useState } from 'react';
import { AlertTriangle, Plus, Trash2, XCircle } from 'lucide-react';
import {
  analyzePipeline,
  PIPELINE_PRESETS,
  runPipeline,
  STAGE_IDS,
  STAGE_INFO,
  type StageId,
} from '../../sim/devops/pipeline';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { cn } from '../../ui/cn';
import type { WidgetProps } from '../types';
import { Stat } from '../common/charts';
import { Select } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_PIPELINE_STATE, pipelineStateSchema, type PipelineWidgetState } from './states';

const mins = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function PipelineBuilder({ onInteract }: WidgetProps) {
  const [st, setSt, reset] = useWidgetState<PipelineWidgetState>(
    'pipeline-builder',
    pipelineStateSchema,
    DEFAULT_PIPELINE_STATE,
  );
  const a = useMemo(() => analyzePipeline(st.stages), [st.stages]);
  const run = useMemo(() => runPipeline(st.stages, st.failing), [st.stages, st.failing]);
  const missing = STAGE_IDS.filter((id) => !st.stages.some((s) => s.id === id));
  const [toAdd, setToAdd] = useState<string>('');
  const update = (next: PipelineWidgetState) => {
    setSt(next);
    onInteract();
  };
  const toggleNeed = (id: StageId, dep: StageId) =>
    update({
      ...st,
      stages: st.stages.map((s) =>
        s.id !== id
          ? s
          : {
              ...s,
              needs: s.needs.includes(dep) ? s.needs.filter((n) => n !== dep) : [...s.needs, dep],
            },
      ),
    });
  const ordered = [...st.stages].sort((x, y) => STAGE_IDS.indexOf(x.id) - STAGE_IDS.indexOf(y.id));
  const span = Math.max(1, ...run.map((r) => r.end));
  const addId = (toAdd && missing.includes(toAdd as StageId) ? toAdd : missing[0]) as
    StageId | undefined;

  return (
    <WidgetFrame
      title="Pipeline Builder"
      state={st}
      schema={pipelineStateSchema}
      onApply={update}
      onReset={reset}
      liveSummary={`${a.valid ? 'Valid pipeline' : `${a.issues.filter((i) => i.severity === 'error').length} errors`}. Wall-clock time ${mins(a.wallSeconds)}, ${mins(a.sequentialSeconds)} if run one by one.`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Stage durations are fixed and there are unlimited parallel runners. Real CI waits for
            free runners and caches.
          </li>
          <li>Manual approval counts as 0 seconds; in real life it waits for a person.</li>
          <li>
            The safety rules are a reasonable default policy for ShopStack, not a universal
            standard.
          </li>
        </ul>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(PIPELINE_PRESETS) as (keyof typeof PIPELINE_PRESETS)[]).map((k) => (
            <Button
              key={k}
              size="sm"
              onClick={() => update({ stages: PIPELINE_PRESETS[k].pipeline, failing: [] })}
            >
              {PIPELINE_PRESETS[k].label}
            </Button>
          ))}
        </div>

        <ul className="space-y-2">
          {ordered.map((s) => {
            const others = ordered.filter((o) => o.id !== s.id);
            const failing = st.failing.includes(s.id);
            return (
              <li key={s.id} className="rounded-lg border border-border p-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{STAGE_INFO[s.id].label}</span>
                  <span className="font-mono text-xs text-muted">
                    {mins(STAGE_INFO[s.id].seconds)}
                  </span>
                  {a.criticalPath.includes(s.id) && <Badge tone="accent">critical path</Badge>}
                  <span className="ml-auto flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-pressed={failing}
                      onClick={() =>
                        update({
                          ...st,
                          failing: failing
                            ? st.failing.filter((f) => f !== s.id)
                            : [...st.failing, s.id],
                        })
                      }
                    >
                      {failing ? 'Will fail' : 'Inject failure'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Remove ${STAGE_INFO[s.id].label}`}
                      onClick={() =>
                        update({
                          stages: st.stages
                            .filter((x) => x.id !== s.id)
                            .map((x) => ({ ...x, needs: x.needs.filter((n) => n !== s.id) })),
                          failing: st.failing.filter((f) => f !== s.id),
                        })
                      }
                      icon={<Trash2 size={14} aria-hidden="true" />}
                    />
                  </span>
                </div>
                {others.length > 0 && (
                  <fieldset className="mt-1">
                    <legend className="text-xs text-muted">Waits for:</legend>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {others.map((o) => {
                        const on = s.needs.includes(o.id);
                        return (
                          <button
                            key={o.id}
                            type="button"
                            aria-pressed={on}
                            onClick={() => toggleNeed(s.id, o.id)}
                            className={cn(
                              'min-h-9 rounded-full border px-2.5 text-xs',
                              on
                                ? 'border-accent bg-surface-2 text-text'
                                : 'border-dashed border-border text-muted',
                            )}
                          >
                            {on ? '✓ ' : ''}
                            {STAGE_INFO[o.id].label}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                )}
              </li>
            );
          })}
        </ul>
        {missing.length > 0 && addId && (
          <div className="flex flex-wrap items-end gap-2">
            <Select
              label="Add a stage"
              value={addId}
              options={missing.map((m) => ({ value: m, label: STAGE_INFO[m].label }))}
              onChange={setToAdd}
            />
            <Button
              icon={<Plus size={16} aria-hidden="true" />}
              onClick={() => update({ ...st, stages: [...st.stages, { id: addId, needs: [] }] })}
            >
              Add
            </Button>
          </div>
        )}

        <dl className="grid grid-cols-3 gap-2">
          <Stat label="Wall-clock time" value={mins(a.wallSeconds)} />
          <Stat label="One at a time" value={mins(a.sequentialSeconds)} />
          <Stat
            label="Status"
            value={a.valid ? 'Valid' : 'Unsafe'}
            tone={a.valid ? 'success' : 'danger'}
          />
        </dl>
        {a.issues.length > 0 && (
          <ul className="space-y-1 text-sm">
            {a.issues.map((i, k) => (
              <li key={k} className="flex gap-2">
                {i.severity === 'error' ? (
                  <XCircle size={16} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
                ) : (
                  <AlertTriangle
                    size={16}
                    className="mt-0.5 shrink-0 text-warning"
                    aria-hidden="true"
                  />
                )}
                <span>
                  <span className="sr-only">{i.severity}: </span>
                  {i.message}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div>
          <p className="mb-1 text-sm font-semibold">
            Simulated run{' '}
            {st.failing.length > 0 &&
              `(with ${st.failing.length} injected failure${st.failing.length > 1 ? 's' : ''})`}
          </p>
          <ol className="space-y-1">
            {run
              .slice()
              .sort(
                (x, y) => x.start - y.start || STAGE_IDS.indexOf(x.id) - STAGE_IDS.indexOf(y.id),
              )
              .map((r) => (
                <li
                  key={r.id}
                  className="grid grid-cols-[8rem_1fr] items-center gap-2 text-xs sm:grid-cols-[10rem_1fr]"
                >
                  <span className="truncate">
                    {STAGE_INFO[r.id].label}{' '}
                    <span
                      className={
                        r.status === 'success'
                          ? 'text-success'
                          : r.status === 'failed'
                            ? 'text-danger'
                            : 'text-muted'
                      }
                    >
                      ({r.status})
                    </span>
                  </span>
                  <span className="relative h-5 rounded bg-surface-2" title={r.reason}>
                    <span
                      className="absolute inset-y-0 rounded"
                      style={{
                        left: `${(100 * r.start) / span}%`,
                        width: `${Math.max(1, (100 * (r.end - r.start)) / span)}%`,
                        background:
                          r.status === 'success'
                            ? 'var(--success)'
                            : r.status === 'failed'
                              ? 'var(--danger)'
                              : 'var(--border-strong)',
                        opacity: r.status === 'skipped' ? 0.5 : 1,
                      }}
                    />
                    <span className="sr-only">
                      starts at {mins(r.start)}, ends at {mins(r.end)}
                      {r.reason ? `, ${r.reason}` : ''}
                    </span>
                  </span>
                </li>
              ))}
          </ol>
        </div>
      </div>
    </WidgetFrame>
  );
}
