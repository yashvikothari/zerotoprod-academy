import { ACTIONS, evaluatePostmortem, FACTORS, STATEMENTS } from '../../sim/sre/postmortem';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Badge } from '../../ui/Badge';
import { CodeBlock } from '../../ui/CodeBlock';
import type { WidgetProps } from '../types';
import { Stat } from '../common/charts';
import { Checkbox, Field } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_POSTMORTEM_STATE, postmortemStateSchema, type PostmortemState } from './states';

export default function PostmortemBuilder({ onInteract }: WidgetProps) {
  const [st, setSt, reset] = useWidgetState<PostmortemState>('postmortem-builder', postmortemStateSchema, DEFAULT_POSTMORTEM_STATE);
  const r = evaluatePostmortem(st);
  const update = (p: Partial<PostmortemState>) => {
    setSt({ ...st, ...p });
    onInteract();
  };
  const action = (id: string) => st.actions.find((a) => a.id === id);
  return (
    <WidgetFrame
      title="Interactive Blameless Postmortem Builder"
      state={st}
      schema={postmortemStateSchema}
      onApply={(s) => update(s)}
      onReset={reset}
      liveSummary={`Postmortem score ${r.score}. ${r.actionIssues.length} action item issues.`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>One incident, with a fixed set of statements, factors and action items to choose from. A real postmortem is written, discussed and reviewed by the people involved.</li>
        </ul>
      }
    >
      <div className="space-y-4">
        <fieldset className="rounded-lg border border-border p-3">
          <legend className="px-1 text-sm font-semibold">1. Draft timeline: tick the statements that blame a person</legend>
          {STATEMENTS.map((s) => (
            <div key={s.id}>
              <Checkbox label={s.text} checked={!!st.flagged[s.id]} onChange={(v) => update({ flagged: { ...st.flagged, [s.id]: v } })} />
              {st.flagged[s.id] && s.blameful && <p className="ml-8 text-xs text-success">Rewritten: {s.rewrite}</p>}
              {st.flagged[s.id] && !s.blameful && <p className="ml-8 text-xs text-warning">This is a plain fact, not blame. Keep it.</p>}
            </div>
          ))}
        </fieldset>
        <fieldset className="rounded-lg border border-border p-3">
          <legend className="px-1 text-sm font-semibold">2. Contributing factors (system conditions, not people)</legend>
          {FACTORS.map((f) => (
            <Checkbox key={f.id} label={f.text} checked={st.factors.includes(f.id)} onChange={(v) => update({ factors: v ? [...st.factors, f.id] : st.factors.filter((x) => x !== f.id) })} />
          ))}
        </fieldset>
        <fieldset className="rounded-lg border border-border p-3">
          <legend className="px-1 text-sm font-semibold">3. Action items with an owner and a due date</legend>
          <ul className="space-y-2">
            {ACTIONS.map((a) => {
              const cur = action(a.id);
              return (
                <li key={a.id} className="rounded-lg border border-border p-2">
                  <Checkbox label={a.text} checked={!!cur} onChange={(v) => update({ actions: v ? [...st.actions, { id: a.id, owner: '', due: '' }] : st.actions.filter((x) => x.id !== a.id) })} />
                  {cur && (
                    <div className="mt-1 grid grid-cols-2 gap-2">
                      <Field label="Owner">
                        {(id) => <input id={id} value={cur.owner} onChange={(e) => update({ actions: st.actions.map((x) => (x.id === a.id ? { ...x, owner: e.target.value.slice(0, 40) } : x)) })} className="min-h-11 w-full rounded-lg border border-border-strong bg-bg px-2 text-sm" />}
                      </Field>
                      <Field label="Due (YYYY-MM-DD)">
                        {(id) => <input id={id} value={cur.due} placeholder="2026-06-01" onChange={(e) => update({ actions: st.actions.map((x) => (x.id === a.id ? { ...x, due: e.target.value.slice(0, 10) } : x)) })} className="min-h-11 w-full rounded-lg border border-border-strong bg-bg px-2 font-mono text-sm" />}
                      </Field>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </fieldset>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-live="polite">
          <Stat label="Score" value={r.score} tone={r.score >= 80 ? 'success' : 'warning'} />
          <Stat label="Blame handled" value={`${r.blameCorrect}/${STATEMENTS.length}`} />
          <Stat label="Factors found" value={`${r.factorsCorrect}/${FACTORS.filter((f) => f.contributing).length}`} />
          <Stat label="Wrong factors" value={r.factorsWrong} tone={r.factorsWrong ? 'danger' : undefined} />
        </dl>
        <p className="flex flex-wrap gap-2 text-sm">
          Actions cover: <Badge tone={r.coverage.prevent ? 'success' : 'neutral'}>prevent</Badge>
          <Badge tone={r.coverage.detect ? 'success' : 'neutral'}>detect</Badge>
          <Badge tone={r.coverage.mitigate ? 'success' : 'neutral'}>mitigate</Badge>
        </p>
        {r.actionIssues.length > 0 && (
          <ul className="list-disc pl-5 text-sm text-warning">
            {r.actionIssues.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        )}
        <CodeBlock code={r.markdown} lang="text" caption="Your postmortem draft (copy it into your wiki)" />
      </div>
    </WidgetFrame>
  );
}
