import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { ATTACKS, evaluateGates, GATE_INFO, GATES, minimalGateSet } from '../../sim/devsecops/pipelineSecurity';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { cn } from '../../ui/cn';
import type { WidgetProps } from '../types';
import { Stat } from '../common/charts';
import { Checkbox } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_GATEKEEPER_STATE, gatekeeperStateSchema, type GatekeeperState } from './states';

export default function SecurityGatekeeper({ onInteract }: WidgetProps) {
  const [st, setSt, reset] = useWidgetState<GatekeeperState>('security-gatekeeper', gatekeeperStateSchema, DEFAULT_GATEKEEPER_STATE);
  const r = evaluateGates(st.gates);
  const set = (gates: GatekeeperState['gates']) => {
    setSt({ gates });
    onInteract();
  };
  return (
    <WidgetFrame
      title="Pipeline Security Gatekeeper"
      state={st}
      schema={gatekeeperStateSchema}
      onApply={(s) => set(s.gates)}
      onReset={reset}
      liveSummary={`${r.blocked.length} of ${ATTACKS.length} attacks blocked, ${r.slipped.length} slip through. Gates add ${r.minutesAdded} minutes.`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>Each gate is treated as either catching an attack or not. Real scanners have false positives and false negatives, so layers matter.</li>
          <li>Tool names are examples of the category. Any equivalent tool fills the same role.</li>
        </ul>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <fieldset className="space-y-1">
          <legend className="mb-1 text-sm font-semibold">CI/CD gates for catalog-svc</legend>
          {GATES.map((g) => (
            <Checkbox key={g} label={GATE_INFO[g].label} description={`${GATE_INFO[g].tool}${GATE_INFO[g].minutes ? ` · +${GATE_INFO[g].minutes} min` : ''}${r.redundant.includes(g) ? ' · overlaps with another gate' : ''}`} checked={st.gates.includes(g)} onChange={(on) => set(on ? [...st.gates, g] : st.gates.filter((x) => x !== g))} />
          ))}
          <Button size="sm" className="mt-2" onClick={() => set(minimalGateSet())}>
            Show the smallest set that blocks everything
          </Button>
        </fieldset>
        <div className="space-y-3">
          <dl className="grid grid-cols-3 gap-2">
            <Stat label="Blocked" value={`${r.blocked.length}/${ATTACKS.length}`} tone={r.slipped.length ? 'warning' : 'success'} />
            <Stat label="Slip through" value={r.slipped.length} tone={r.slipped.length ? 'danger' : 'success'} />
            <Stat label="Pipeline time" value={`+${r.minutesAdded} min`} />
          </dl>
          <ul className="space-y-2" aria-live="polite">
            {ATTACKS.map((a) => {
              const blocked = r.blocked.includes(a);
              return (
                <li key={a.id} className={cn('rounded-lg border p-2 text-sm', blocked ? 'border-border' : 'border-danger')}>
                  <p className="flex items-center gap-2 font-medium">
                    {blocked ? <CheckCircle2 size={16} className="shrink-0 text-success" aria-hidden="true" /> : <ShieldAlert size={16} className="shrink-0 text-danger" aria-hidden="true" />}
                    {a.title}
                    <Badge tone={blocked ? 'success' : 'danger'}>{blocked ? 'blocked' : 'slips through'}</Badge>
                  </p>
                  <p className="mt-1 text-xs text-muted">{a.story}</p>
                  {!blocked && (
                    <p className="mt-1 text-xs">
                      Impact: {a.impact} Stopped by: {a.blockedBy.map((g) => GATE_INFO[g].label).join(' or ')}.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </WidgetFrame>
  );
}
