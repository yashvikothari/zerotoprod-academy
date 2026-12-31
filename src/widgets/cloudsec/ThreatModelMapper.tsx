import { ArrowRight } from 'lucide-react';
import { CONTROL_LABEL, CONTROLS, crossesBoundary, evaluateThreatModel, FLOWS, ZONE_LABEL, type Control } from '../../sim/cloudsec/threatModel';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import type { WidgetProps } from '../types';
import { Stat } from '../common/charts';
import { Segmented, Select } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_THREAT_STATE, threatStateSchema, type ThreatState } from './states';

export default function ThreatModelMapper({ onInteract }: WidgetProps) {
  const [st, setSt, reset] = useWidgetState<ThreatState>('threat-model-mapper', threatStateSchema, DEFAULT_THREAT_STATE);
  const r = evaluateThreatModel(st.answers);
  const setAnswer = (id: string, patch: Partial<ThreatState['answers'][string]>) => {
    const cur = st.answers[id] ?? { crosses: null, control: null };
    setSt({ ...st, answers: { ...st.answers, [id]: { ...cur, ...patch } } });
    onInteract();
  };
  return (
    <WidgetFrame
      title="Threat-Model Flow Mapper"
      state={st}
      schema={threatStateSchema}
      onApply={(s) => {
        setSt(s);
        onInteract();
      }}
      onReset={reset}
      liveSummary={st.checked ? `Score ${r.score}: ${r.boundaryCorrect} of ${r.total} boundaries and ${r.controlCorrect} of ${r.total} controls right.` : 'Mark every flow, then check your model.'}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>A simplified data-flow diagram of ShopStack with six zones. Real threat models also consider insiders, the supply chain and physical access.</li>
          <li>Each flow has one or two accepted controls; others may be reasonable, so read the explanation rather than only the score.</li>
        </ul>
      }
    >
      <div className="space-y-3">
        <p className="text-sm">For each data flow: does it cross a trust boundary (from one zone to another)? Then pick the control that best protects that entry point.</p>
        <ul className="space-y-2">
          {FLOWS.map((f) => {
            const a = st.answers[f.id];
            const crossOk = st.checked ? a?.crosses === crossesBoundary(f) : null;
            const ctrlOk = st.checked ? !!a?.control && f.good.includes(a.control) : null;
            return (
              <li key={f.id} className="rounded-lg border border-border p-2 text-sm">
                <p className="flex flex-wrap items-center gap-1 font-medium">
                  {f.from} <ArrowRight size={14} aria-hidden="true" /> {f.to}
                  <span className="text-xs font-normal text-muted">
                    ({ZONE_LABEL[f.fromZone]} → {ZONE_LABEL[f.toZone]}) · {f.data}
                  </span>
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <Segmented<'yes' | 'no' | 'unset'>
                    label="Crosses a trust boundary?"
                    value={a?.crosses === true ? 'yes' : a?.crosses === false ? 'no' : 'unset'}
                    options={[
                      { value: 'yes', label: 'Yes' },
                      { value: 'no', label: 'No' },
                    ]}
                    onChange={(v) => setAnswer(f.id, { crosses: v === 'yes' })}
                  />
                  <Select<Control | ''>
                    label="Best control"
                    value={a?.control ?? ''}
                    options={[{ value: '', label: 'Choose…' }, ...CONTROLS.map((c) => ({ value: c, label: CONTROL_LABEL[c] }))]}
                    onChange={(v) => setAnswer(f.id, { control: v === '' ? null : v })}
                  />
                </div>
                {st.checked && (
                  <p className="mt-1 text-xs">
                    <Badge tone={crossOk ? 'success' : 'danger'}>{crossesBoundary(f) ? 'crosses' : 'same zone'}</Badge>{' '}
                    <Badge tone={ctrlOk ? 'success' : 'danger'}>{ctrlOk ? 'control ok' : `better: ${CONTROL_LABEL[f.good[0] as Control]}`}</Badge>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        <Button
          variant="primary"
          onClick={() => {
            setSt({ ...st, checked: true });
            onInteract();
          }}
        >
          Check my threat model
        </Button>
        {st.checked && (
          <dl className="grid grid-cols-3 gap-2" aria-live="polite">
            <Stat label="Score" value={r.score} tone={r.score >= 80 ? 'success' : 'warning'} />
            <Stat label="Boundaries right" value={`${r.boundaryCorrect}/${r.total}`} />
            <Stat label="Controls right" value={`${r.controlCorrect}/${r.total}`} />
          </dl>
        )}
      </div>
    </WidgetFrame>
  );
}
