import { AlertTriangle, Trash2 } from 'lucide-react';
import { evaluatePolicy, NARROWER, USAGE } from '../../sim/cloudsec/iam';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Button } from '../../ui/Button';
import type { WidgetProps } from '../types';
import { Stat } from '../common/charts';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_IAM_STATE, iamStateSchema, type IamState } from './states';

export default function IamTrimmer({ onInteract }: WidgetProps) {
  const [st, setSt, reset] = useWidgetState<IamState>('iam-trimmer', iamStateSchema, DEFAULT_IAM_STATE);
  const r = evaluatePolicy(st.grants);
  const set = (grants: IamState['grants']) => {
    setSt({ grants });
    onInteract();
  };
  return (
    <WidgetFrame
      title="IAM Policy Least-Privilege Trimmer"
      state={st}
      schema={iamStateSchema}
      onApply={(s) => set(s.grants)}
      onReset={reset}
      liveSummary={r.broken.length ? `${r.broken.length} actions the service needs are now denied.` : `Least-privilege score ${r.score}. ${r.excess.length} unused permissions, ${r.dangerous.length} dangerous.`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>Permissions are generic "service:Action" names on ShopStack resources, not one provider&apos;s syntax. Patterns support a trailing *.</li>
          <li>Ninety days of logs show normal use. Rare but legitimate actions (yearly jobs, incident tooling) need their own review.</li>
        </ul>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <p className="text-sm font-semibold">Policy attached to the orders-svc role</p>
          <ul className="space-y-2">
            {st.grants.map((g) => {
              const base = g.id.slice(0, 2);
              const options = (NARROWER[base] ?? []).filter((n) => !st.grants.some((x) => x.id === n.id));
              return (
                <li key={g.id} className="rounded-lg border border-border p-2 text-sm">
                  <div className="flex items-start gap-2">
                    <code className="min-w-0 flex-1 break-words">
                      Allow {g.action} on {g.resource}
                    </code>
                    <Button size="sm" variant="ghost" aria-label={`Remove ${g.action} on ${g.resource}`} onClick={() => set(st.grants.filter((x) => x.id !== g.id))} icon={<Trash2 size={14} aria-hidden="true" />} />
                  </div>
                  {g.id.length === 2 && options.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      <span className="text-xs text-muted">Replace with:</span>
                      {options.map((n) => (
                        <button key={n.id} type="button" className="min-h-9 rounded-full border border-border-strong px-2 font-mono text-xs hover:bg-surface-2" onClick={() => set([...st.grants.filter((x) => x.id !== g.id), n])}>
                          {n.action} on {n.resource}
                        </button>
                      ))}
                    </div>
                  )}
                  {g.id.length > 2 && options.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {options.map((n) => (
                        <button key={n.id} type="button" className="min-h-9 rounded-full border border-dashed border-border-strong px-2 font-mono text-xs" onClick={() => set([...st.grants, n])}>
                          + {n.action} on {n.resource}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted">Actually used in the last 90 days: {USAGE.map((u) => `${u.action} on ${u.resource} (${u.count.toLocaleString('en-US')})`).join('; ')}.</p>
        </div>
        <div className="space-y-3" aria-live="polite">
          <dl className="grid grid-cols-3 gap-2">
            <Stat label="Score" value={r.score} tone={r.score === 100 ? 'success' : r.score === 0 ? 'danger' : 'warning'} />
            <Stat label="Unused permissions" value={r.excess.length} />
            <Stat label="Dangerous" value={r.dangerous.length} tone={r.dangerous.length ? 'danger' : 'success'} />
          </dl>
          {r.broken.map((b) => (
            <p key={b.action + b.resource} role="alert" className="flex gap-2 rounded-lg border border-danger p-2 text-sm">
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
              orders-svc would now fail: {b.action} on {b.resource} is denied ({b.count.toLocaleString('en-US')} calls in 90 days).
            </p>
          ))}
          {r.dangerous.length > 0 && (
            <div>
              <p className="text-sm font-semibold">Still allowed and never used, but dangerous</p>
              <ul className="mt-1 list-disc pl-5 font-mono text-xs">
                {r.dangerous.slice(0, 8).map((d) => (
                  <li key={d.action + d.resource}>
                    {d.action} on {d.resource}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {r.score === 100 && <p className="rounded-lg border border-success p-2 text-sm">Least privilege: the role can do exactly what the service uses, and nothing else.</p>}
        </div>
      </div>
    </WidgetFrame>
  );
}
