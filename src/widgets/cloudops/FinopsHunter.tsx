import { AlertTriangle } from 'lucide-react';
import { evaluateFinops, RESOURCES, type Decision } from '../../sim/cloudops/finops';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Badge } from '../../ui/Badge';
import type { WidgetProps } from '../types';
import { Stat } from '../common/charts';
import { Segmented } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_FINOPS_STATE, finopsStateSchema, type FinopsState } from './states';

const usd = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`;

export default function FinopsHunter({ onInteract }: WidgetProps) {
  const [st, setSt, reset] = useWidgetState<FinopsState>('finops-hunter', finopsStateSchema, DEFAULT_FINOPS_STATE);
  const r = evaluateFinops(st.decisions);
  const decided = Object.keys(st.decisions).length;
  const done = decided === RESOURCES.length;
  return (
    <WidgetFrame
      title="FinOps Cost-Leak Hunter"
      state={st}
      schema={finopsStateSchema}
      onApply={(s) => {
        setSt(s);
        onInteract();
      }}
      onReset={reset}
      liveSummary={`${decided} of ${RESOURCES.length} resources decided.${done ? ` Saved ${usd(r.saved)} per month, ${r.incidents.length} risky deletions.` : ''}`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>Prices are illustrative, not any provider&apos;s list prices. The shape of the bill is realistic: NAT data processing, CDN egress and idle compute are common leaks.</li>
          <li>Results appear after you have decided on every resource, so you judge each one on its facts.</li>
        </ul>
      }
    >
      <div className="space-y-4">
        <p className="text-sm">
          This month&apos;s bill is {usd(r.monthlyBefore)}. For each line, decide: keep it, delete it, or fix how it is used.
        </p>
        <ul className="space-y-2">
          {RESOURCES.map((res) => {
            const d = st.decisions[res.id];
            const wrong = done && d !== res.correct;
            return (
              <li key={res.id} className="rounded-lg border border-border p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium break-words">{res.name}</p>
                    <p className="text-xs text-muted">
                      {res.kind} · {usd(res.monthly)}/month
                    </p>
                    <ul className="mt-1 list-disc pl-5 text-xs">
                      {res.facts.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  </div>
                  <Segmented<Decision>
                    label={`Decision for ${res.name}`}
                    value={d ?? ('none' as Decision)}
                    options={[
                      { value: 'keep', label: 'Keep' },
                      { value: 'delete', label: 'Delete' },
                      { value: 'fix', label: 'Fix' },
                    ]}
                    onChange={(v) => {
                      setSt({ decisions: { ...st.decisions, [res.id]: v } });
                      onInteract();
                    }}
                  />
                </div>
                {done && (
                  <p className="mt-2 text-sm">
                    {wrong ? <Badge tone="danger">Better: {res.correct}</Badge> : <Badge tone="success">Right call</Badge>} {res.lesson}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        {done && (
          <>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Saved per month" value={usd(r.saved)} tone="success" />
              <Stat label="Savings missed" value={usd(r.missedSavings)} tone={r.missedSavings ? 'warning' : undefined} />
              <Stat label="Right calls" value={`${r.correct}/${r.total}`} />
              <Stat label="Risky deletions" value={r.incidents.length} tone={r.incidents.length ? 'danger' : 'success'} />
            </dl>
            {r.incidents.map((i) => (
              <p key={i.id} role="alert" className="flex gap-2 rounded-lg border border-danger p-2 text-sm">
                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
                {i.text}
              </p>
            ))}
          </>
        )}
      </div>
    </WidgetFrame>
  );
}
