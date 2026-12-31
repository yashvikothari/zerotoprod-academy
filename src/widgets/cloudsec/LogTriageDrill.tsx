import { CONTAINMENT, EVENTS, evaluateTriage, type Verdict } from '../../sim/cloudsec/logTriage';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { cn } from '../../ui/cn';
import type { WidgetProps } from '../types';
import { Stat } from '../common/charts';
import { Segmented } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_TRIAGE_STATE, triageStateSchema, type TriageState } from './states';

export default function LogTriageDrill({ onInteract }: WidgetProps) {
  const [st, setSt, reset] = useWidgetState<TriageState>('log-triage-drill', triageStateSchema, DEFAULT_TRIAGE_STATE);
  const r = evaluateTriage(st.verdicts, st.containment);
  const update = (p: Partial<TriageState>) => {
    setSt({ ...st, ...p });
    onInteract();
  };
  const all = EVENTS.every((e) => st.verdicts[e.id]);
  return (
    <WidgetFrame
      title="Security Log Triage Drill"
      state={st}
      schema={triageStateSchema}
      onApply={(s) => update(s)}
      onReset={reset}
      liveSummary={st.submitted ? `Score ${r.score}. ${r.correct} of ${r.total} events classified correctly. Containment ${r.containmentCorrect ? 'correct' : 'not the best first step'}.` : 'Classify every event, then submit.'}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>Nine hand-written events from cloud audit, Kubernetes audit, storage access and SSH logs. Real triage starts from thousands, filtered by detection rules.</li>
          <li>Addresses and users are fictional ShopStack values.</li>
        </ul>
      }
    >
      <div className="space-y-3">
        <p className="text-sm">It is 02:30. A detection rule flagged unusual activity. Classify each event and choose the first containment step.</p>
        <ul className="space-y-2">
          {EVENTS.map((e) => (
            <li key={e.id} className={cn('rounded-lg border p-2 text-sm', st.submitted && st.verdicts[e.id] !== e.verdict ? 'border-danger' : 'border-border')}>
              <p className="font-mono text-xs break-words">
                {e.time} [{e.source}] actor={e.actor} ip={e.ip}
              </p>
              <p className="font-medium break-words">{e.event}</p>
              <Segmented<Verdict>
                label="Verdict"
                value={st.verdicts[e.id] ?? ('unset' as Verdict)}
                options={[
                  { value: 'benign', label: 'Benign' },
                  { value: 'suspicious', label: 'Suspicious' },
                  { value: 'malicious', label: 'Malicious' },
                ]}
                onChange={(v) => update({ verdicts: { ...st.verdicts, [e.id]: v }, submitted: false })}
              />
              {st.submitted && (
                <p className="mt-1 text-xs">
                  <Badge tone={st.verdicts[e.id] === e.verdict ? 'success' : 'danger'}>{e.verdict}</Badge> {e.why}
                </p>
              )}
            </li>
          ))}
        </ul>
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">First containment step</legend>
          <ul className="space-y-1">
            {CONTAINMENT.map((c) => (
              <li key={c.id}>
                <button type="button" aria-pressed={st.containment === c.id} onClick={() => update({ containment: c.id, submitted: false })} className={cn('w-full rounded-lg border p-2 text-left text-sm', st.containment === c.id ? 'border-accent bg-surface-2' : 'border-border')}>
                  {c.text}
                </button>
              </li>
            ))}
          </ul>
        </fieldset>
        <Button variant="primary" disabled={!all || !st.containment} onClick={() => update({ submitted: true })}>
          Submit triage
        </Button>
        {st.submitted && (
          <div aria-live="polite" className="space-y-2">
            <dl className="grid grid-cols-3 gap-2">
              <Stat label="Score" value={r.score} tone={r.score >= 80 ? 'success' : 'warning'} />
              <Stat label="Missed malicious" value={r.missedMalicious.length} tone={r.missedMalicious.length ? 'danger' : 'success'} />
              <Stat label="False alarms" value={r.falseAlarms.length} />
            </dl>
            <p className="rounded-lg bg-surface-2 p-2 text-sm">
              The chain: an admin login without MFA from 198.51.100.77, a new long-lived access key, the invoices bucket made public, then a bulk anonymous download. Contain the identity first: disable the user, revoke keys and sessions, revert the policy. Then rotate anything that account could read.
            </p>
          </div>
        )}
      </div>
    </WidgetFrame>
  );
}
