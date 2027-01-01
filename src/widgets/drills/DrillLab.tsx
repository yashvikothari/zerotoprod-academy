import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { AlertTriangle, CheckCircle2, Circle, Lightbulb, Search, Wrench, XCircle } from 'lucide-react';
import { getDrill } from '../../content/labs';
import { evaluateDrill, takeAction, type DrillScenario } from '../../sim/drills/engine';
import { useWidgetState } from '../../hooks/useWidgetState';
import { useAppStore } from '../../store';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { ScrollArea } from '../../ui/ScrollArea';
import { cn } from '../../ui/cn';
import type { WidgetProps } from '../types';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_DRILL_STATE, drillStateSchema, type DrillWidgetState } from './state';

export const LAB_XP = 50;

/** Deterministic display order so trap actions are not grouped together. */
function shuffleStable<T extends { id: string }>(items: T[]): T[] {
  const key = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return [...items].sort((a, b) => key(a.id) - key(b.id));
}

function DrillLab({ scenario, onInteract }: WidgetProps & { scenario: DrillScenario }) {
  const [st, setSt, reset] = useWidgetState<DrillWidgetState>(scenario.id, drillStateSchema, DEFAULT_DRILL_STATE);
  const r = useMemo(() => evaluateDrill(scenario, st.taken), [scenario, st.taken]);
  const awardXp = useAppStore((s) => s.awardXp);
  const [hints, setHints] = useState(0);
  const inspect = useMemo(() => scenario.actions.filter((a) => a.kind === 'inspect'), [scenario]);
  const change = useMemo(() => shuffleStable(scenario.actions.filter((a) => a.kind !== 'inspect')), [scenario]);
  const succeeded = new Set(r.log.filter((e) => !e.blocked).map((e) => e.action.id));
  const takeawayDone = st.takeaway.correct;
  const finished = r.complete && takeawayDone;

  useEffect(() => {
    if (finished) awardXp(`lab:${scenario.id}`, LAB_XP);
  }, [finished, awardXp, scenario.id]);

  const run = (id: string) => {
    setSt({ ...st, taken: takeAction(scenario, st.taken, id) });
    onInteract();
  };
  const answer = (choice: string) => {
    if (st.takeaway.correct) return;
    setSt({ ...st, takeaway: { choice, correct: choice === scenario.takeaway.correct, attempts: st.takeaway.attempts + 1 } });
    onInteract();
  };

  const actionButton = (a: DrillScenario['actions'][number]) => (
    <li key={a.id}>
      <button
        type="button"
        onClick={() => run(a.id)}
        disabled={succeeded.has(a.id)}
        className={cn(
          'w-full rounded-lg border px-3 py-2 text-left font-mono text-xs leading-relaxed [overflow-wrap:anywhere]',
          succeeded.has(a.id) ? 'border-border text-muted' : 'border-border-strong hover:bg-surface-2',
        )}
      >
        {succeeded.has(a.id) && <span className="sr-only">Done: </span>}
        {a.label}
      </button>
    </li>
  );

  return (
    <WidgetFrame
      title={scenario.title}
      state={st}
      schema={drillStateSchema}
      onApply={(s) => {
        setSt(s);
        onInteract();
      }}
      onReset={() => {
        reset();
        setHints(0);
      }}
      liveSummary={`${r.goalsMet.length} of ${scenario.goals.length} goals met, ${r.trapsHit.length} traps hit, score ${r.score}.${finished ? ' Lab complete.' : ''}`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>A scripted scenario: outputs are fixed, realistic examples, and only the listed actions are possible.</li>
          <li>Nothing runs on a real system. Hosts, IPs and credentials are fictional ShopStack values.</li>
          <li>Real incidents are messier: several people, partial information, and dashboards that lag.</li>
        </ul>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border-l-4 border-danger bg-surface-2 p-3 text-sm">
          <p className="font-semibold">Situation</p>
          <ul className="mt-1 space-y-1">
            {scenario.situation.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-3">
            <section aria-labelledby={`${scenario.id}-inspect`}>
              <h4 id={`${scenario.id}-inspect`} className="mb-1 flex items-center gap-2 text-sm font-semibold">
                <Search size={16} aria-hidden="true" /> Inspect
              </h4>
              <ul className="space-y-1">{inspect.map(actionButton)}</ul>
            </section>
            <section aria-labelledby={`${scenario.id}-change`}>
              <h4 id={`${scenario.id}-change`} className="mb-1 flex items-center gap-2 text-sm font-semibold">
                <Wrench size={16} aria-hidden="true" /> Change something
              </h4>
              <p className="mb-1 text-xs text-muted">Some of these are traps. Think before you click.</p>
              <ul className="space-y-1">{change.map(actionButton)}</ul>
            </section>
          </div>

          <div className="min-w-0 space-y-3">
            <section aria-labelledby={`${scenario.id}-goals`}>
              <h4 id={`${scenario.id}-goals`} className="mb-1 text-sm font-semibold">
                Goals ({r.goalsMet.length}/{scenario.goals.length})
              </h4>
              <ul className="space-y-1 text-sm">
                {scenario.goals.map((g) => {
                  const ok = r.goalsMet.includes(g.id);
                  return (
                    <li key={g.id} className="flex items-start gap-2">
                      {ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-success" aria-hidden="true" /> : <Circle size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />}
                      <span>
                        {g.text}
                        <span className="sr-only">{ok ? ' (done)' : ' (not yet)'}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-sm">
                Score: <strong className="font-mono">{r.score}</strong>/100 · Traps hit: <strong className={r.trapsHit.length ? 'text-danger' : ''}>{r.trapsHit.length}</strong>
              </p>
            </section>

            {r.trapsHit.map((t) => (
              <div key={t.id} role="alert" className="rounded-lg border border-danger p-2 text-sm">
                <p className="flex items-center gap-2 font-semibold text-danger">
                  <AlertTriangle size={16} aria-hidden="true" /> Trap: {t.trap?.title}
                </p>
                <p className="mt-1">{t.trap?.why}</p>
              </div>
            ))}

            <div>
              {scenario.hints.slice(0, hints).map((h, i) => (
                <p key={i} className="mb-1 flex gap-2 rounded-lg border-l-4 border-warning bg-surface-2 p-2 text-sm">
                  <Lightbulb size={16} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
                  <span className="min-w-0">
                    <strong>Hint {i + 1}:</strong> {h}
                  </span>
                </p>
              ))}
              {hints < 3 && !r.complete && (
                <Button size="sm" onClick={() => setHints(hints + 1)} icon={<Lightbulb size={16} aria-hidden="true" />}>
                  Show hint {hints + 1} of 3
                </Button>
              )}
            </div>
          </div>
        </div>

        <ScrollArea label={`${scenario.title} console`} className="max-h-80 rounded-lg border border-border bg-bg p-3">
          <ol className="space-y-2 font-mono text-xs leading-relaxed" aria-live="polite">
            {r.log.length === 0 && <li className="text-muted">Pick an action to see its output here.</li>}
            {r.log.map((e, i) => (
              <li key={i}>
                <p className="text-accent break-words">$ {e.action.label}</p>
                {e.lines.map((l, j) => (
                  <p key={j} className={cn('break-words whitespace-pre-wrap', e.blocked ? 'text-warning' : e.action.kind === 'trap' ? 'text-danger' : '')}>
                    {l}
                  </p>
                ))}
              </li>
            ))}
          </ol>
        </ScrollArea>

        {r.complete && (
          <div className="space-y-3 rounded-lg border border-success p-3">
            <p className="flex items-center gap-2 font-semibold text-success">
              <CheckCircle2 size={18} aria-hidden="true" /> All goals met
            </p>
            {scenario.debrief.map((d) => (
              <p key={d} className="text-sm">
                {d}
              </p>
            ))}
            <fieldset>
              <legend className="font-semibold">First-principles takeaway: {scenario.takeaway.prompt}</legend>
              <ul className="mt-2 space-y-1">
                {scenario.takeaway.options.map((o) => {
                  const picked = st.takeaway.choice === o.id;
                  return (
                    <li key={o.id}>
                      <button
                        type="button"
                        aria-pressed={picked}
                        disabled={takeawayDone}
                        onClick={() => answer(o.id)}
                        className={cn('w-full rounded-lg border p-2 text-left text-sm', picked ? 'border-accent bg-surface-2' : 'border-border')}
                      >
                        {o.text}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div aria-live="polite" className="mt-2 text-sm">
                {st.takeaway.choice && !st.takeaway.correct && (
                  <p className="flex items-center gap-2 text-danger">
                    <XCircle size={16} aria-hidden="true" /> Not quite. Try another answer.
                  </p>
                )}
                {takeawayDone && (
                  <p>
                    <Badge tone="success">Lab complete, +{LAB_XP} XP</Badge> {scenario.takeaway.explanation}
                  </p>
                )}
              </div>
            </fieldset>
          </div>
        )}
      </div>
    </WidgetFrame>
  );
}

const cache = new Map<string, ComponentType<WidgetProps>>();

/** Returns the widget component for one drill, so each drill can be registered under its own id. */
export function drillComponent(id: string): ComponentType<WidgetProps> {
  let c = cache.get(id);
  if (!c) {
    const scenario = getDrill(id);
    if (!scenario) throw new Error(`Unknown drill: ${id}`);
    const Bound = (props: WidgetProps) => <DrillLab scenario={scenario} {...props} />;
    Bound.displayName = `Drill(${id})`;
    c = Bound;
    cache.set(id, c);
  }
  return c;
}
