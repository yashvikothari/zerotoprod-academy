import { useId, useMemo } from 'react';
import { analyzeDockerfile, OPTIMIZED_DOCKERFILE } from '../../sim/devops/dockerfile';
import { HARDENED_VALUES, lintValues } from '../../sim/devsecops/configFixer';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Button } from '../../ui/Button';
import { cn } from '../../ui/cn';
import type { WidgetProps } from '../types';
import { Stat } from '../common/charts';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_FIXER_STATE, fixerStateSchema, type FixerState } from './states';

export default function ConfigFixer({ onInteract }: WidgetProps) {
  const [st, setSt, reset] = useWidgetState<FixerState>('config-fixer', fixerStateSchema, DEFAULT_FIXER_STATE);
  const dfId = useId();
  const vId = useId();
  const docker = useMemo(() => analyzeDockerfile(st.dockerfile, 'source', true).findings.filter((f) => f.id !== 'DF008'), [st.dockerfile]);
  const values = useMemo(() => lintValues(st.values), [st.values]);
  const all = [...docker.map((f) => ({ ...f, file: 'Dockerfile' })), ...values.findings.map((f) => ({ ...f, file: 'values.yaml' }))];
  const high = all.filter((f) => f.severity === 'high').length;
  const update = (p: Partial<FixerState>) => {
    setSt({ ...st, ...p });
    onInteract();
  };
  return (
    <WidgetFrame
      title="Vulnerable Dockerfile & Helm Values Fixer"
      state={st}
      schema={fixerStateSchema}
      onApply={(s) => update(s)}
      onReset={reset}
      liveSummary={`${all.length} findings, ${high} high severity.`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>The values parser supports nested maps with two-space indentation and simple lists, not full YAML.</li>
          <li>Checks cover common hardening rules (similar to Pod Security restricted). Admission policies in a real cluster enforce more.</li>
        </ul>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <label htmlFor={dfId} className="mb-1 block text-sm font-medium">
              Dockerfile
            </label>
            <textarea id={dfId} rows={12} spellCheck={false} value={st.dockerfile} onChange={(e) => update({ dockerfile: e.target.value.slice(0, 8000) })} className="w-full rounded-lg border border-border-strong bg-bg p-2 font-mono text-xs" />
            <Button size="sm" className="mt-1" onClick={() => update({ dockerfile: OPTIMIZED_DOCKERFILE })}>
              Show a hardened Dockerfile
            </Button>
          </div>
          <div>
            <label htmlFor={vId} className="mb-1 block text-sm font-medium">
              values-prod.yaml
            </label>
            <textarea id={vId} rows={12} spellCheck={false} value={st.values} onChange={(e) => update({ values: e.target.value.slice(0, 8000) })} className="w-full rounded-lg border border-border-strong bg-bg p-2 font-mono text-xs" />
            <Button size="sm" className="mt-1" onClick={() => update({ values: HARDENED_VALUES })}>
              Show hardened values
            </Button>
          </div>
        </div>
        {values.errors.map((e) => (
          <p key={e} className="text-sm text-warning">
            {e}
          </p>
        ))}
        <dl className="grid grid-cols-3 gap-2">
          <Stat label="Findings" value={all.length} tone={all.length ? 'warning' : 'success'} />
          <Stat label="High severity" value={high} tone={high ? 'danger' : 'success'} />
          <Stat label="Files clean" value={`${(docker.length ? 0 : 1) + (values.findings.length ? 0 : 1)}/2`} />
        </dl>
        <ul className="space-y-2" aria-live="polite">
          {all.length === 0 && <li className="text-sm text-success">No findings. Both files pass every rule here.</li>}
          {all.map((f, i) => (
            <li key={`${f.id}-${i}`} className={cn('rounded-lg border-l-4 bg-surface-2 p-2 text-sm', f.severity === 'high' ? 'border-danger' : f.severity === 'medium' ? 'border-warning' : 'border-border-strong')}>
              <p className="font-semibold">
                <span className="font-mono">{f.id}</span> {f.title} <span className="font-normal text-muted">({f.file}{f.line ? `, line ${f.line}` : ''}, {f.severity})</span>
              </p>
              <p className="mt-0.5">{f.detail}</p>
            </li>
          ))}
        </ul>
      </div>
    </WidgetFrame>
  );
}
