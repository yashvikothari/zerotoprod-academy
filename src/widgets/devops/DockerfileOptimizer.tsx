import { useId, useMemo } from 'react';
import {
  analyzeDockerfile,
  NAIVE_DOCKERFILE,
  OPTIMIZED_DOCKERFILE,
} from '../../sim/devops/dockerfile';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { cn } from '../../ui/cn';
import type { WidgetProps } from '../types';
import { Stat } from '../common/charts';
import { Checkbox, Segmented } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_DOCKERFILE_STATE, dockerfileStateSchema, type DockerfileState } from './states';

const secs = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`);

export default function DockerfileOptimizer({ onInteract }: WidgetProps) {
  const [st, setSt, reset] = useWidgetState<DockerfileState>(
    'dockerfile-optimizer',
    dockerfileStateSchema,
    DEFAULT_DOCKERFILE_STATE,
  );
  const r = useMemo(
    () => analyzeDockerfile(st.text, st.scenario, st.dockerignore),
    [st.text, st.scenario, st.dockerignore],
  );
  const editorId = useId();
  const update = (patch: Partial<DockerfileState>) => {
    setSt({ ...st, ...patch });
    onInteract();
  };
  const high = r.findings.filter((f) => f.severity === 'high').length;

  return (
    <WidgetFrame
      title="Dockerfile Optimizer"
      state={st}
      schema={dockerfileStateSchema}
      onApply={(s) => update(s)}
      onReset={reset}
      liveSummary={`Rebuild after this change: ${secs(r.rebuildSeconds)}. Image about ${Math.round(r.imageSizeMb)} MB. ${r.findings.length} findings, ${high} high severity.`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Supports FROM, WORKDIR, COPY, ADD, RUN, ENV, ARG, USER, EXPOSE, CMD, ENTRYPOINT, LABEL
            and HEALTHCHECK. Other instructions are skipped with a warning.
          </li>
          <li>
            Base image sizes, install times and layer sizes are rough, illustrative numbers for a
            small Node.js service.
          </li>
          <li>
            The cache model treats files in three groups: dependency manifests, src/, and everything
            else.
          </li>
        </ul>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => update({ text: NAIVE_DOCKERFILE, dockerignore: false })}>
            Load the first draft
          </Button>
          <Button
            size="sm"
            onClick={() => update({ text: OPTIMIZED_DOCKERFILE, dockerignore: true })}
          >
            Show a fixed version
          </Button>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <label htmlFor={editorId} className="mb-1 block text-sm font-medium">
              Dockerfile for catalog-svc
            </label>
            <textarea
              id={editorId}
              value={st.text}
              onChange={(e) => update({ text: e.target.value.slice(0, 8000) })}
              spellCheck={false}
              rows={18}
              className="w-full rounded-lg border border-border-strong bg-bg p-3 font-mono text-sm leading-relaxed"
            />
            <div className="mt-2 space-y-2">
              <Segmented
                label="Rebuild after"
                value={st.scenario}
                options={[
                  { value: 'source', label: 'Code change in src/' },
                  { value: 'deps', label: 'package.json change' },
                  { value: 'none', label: 'No change' },
                ]}
                onChange={(scenario) => update({ scenario })}
              />
              <Checkbox
                label="A .dockerignore excludes node_modules, .git and .env"
                checked={st.dockerignore}
                onChange={(dockerignore) => update({ dockerignore })}
              />
            </div>
          </div>
          <div className="space-y-3">
            <dl className="grid grid-cols-3 gap-2">
              <Stat
                label="Rebuild time"
                value={secs(r.rebuildSeconds)}
                tone={r.rebuildSeconds > 60 ? 'warning' : 'success'}
              />
              <Stat label="Cold build" value={secs(r.coldBuildSeconds)} />
              <Stat
                label="Image size"
                value={`${Math.round(r.imageSizeMb)} MB`}
                tone={r.imageSizeMb > 500 ? 'danger' : r.imageSizeMb < 300 ? 'success' : undefined}
              />
            </dl>
            <div>
              <p className="mb-1 text-sm font-semibold">Layers on rebuild</p>
              <ol className="space-y-1 font-mono text-xs">
                {r.layers.map((l) => (
                  <li
                    key={`${l.stage}-${l.line}`}
                    className={cn(
                      'flex items-start gap-2 rounded border px-2 py-1',
                      l.cache === 'MISS' ? 'border-warning' : 'border-border',
                    )}
                  >
                    <span className="w-10 shrink-0 text-muted">L{l.line}</span>
                    <Badge
                      tone={
                        l.cache === 'HIT' ? 'success' : l.cache === 'MISS' ? 'warning' : 'neutral'
                      }
                    >
                      {l.cache === 'META' ? 'config' : l.cache === 'HIT' ? 'CACHED' : 'REBUILD'}
                    </Badge>
                    <span className="min-w-0 flex-1 break-words">{l.text}</span>
                    {l.seconds > 0 && <span className="shrink-0 text-warning">{l.seconds}s</span>}
                  </li>
                ))}
              </ol>
              {r.parse.stages.length > 1 && (
                <p className="mt-1 text-xs text-muted">
                  Only stage {r.finalStage + 1} (the last FROM) counts toward the image size.
                </p>
              )}
            </div>
          </div>
        </div>
        {r.parse.warnings.map((w) => (
          <p key={w} className="text-sm text-warning">
            {w}
          </p>
        ))}
        <div>
          <p className="mb-1 text-sm font-semibold">Findings ({r.findings.length})</p>
          {r.findings.length === 0 && (
            <p className="text-sm text-success">
              No findings. This Dockerfile follows every rule this optimizer knows.
            </p>
          )}
          <ul className="space-y-2">
            {r.findings.map((f, i) => (
              <li
                key={`${f.id}-${i}`}
                className={cn(
                  'rounded-lg border-l-4 bg-surface-2 p-2 text-sm',
                  f.severity === 'high'
                    ? 'border-danger'
                    : f.severity === 'medium'
                      ? 'border-warning'
                      : 'border-border-strong',
                )}
              >
                <p className="font-semibold">
                  <span className="font-mono">{f.id}</span> {f.title}
                  {f.line && <span className="font-normal text-muted"> (line {f.line})</span>}
                  <span className="sr-only">, severity {f.severity}</span>
                </p>
                <p className="mt-0.5">{f.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </WidgetFrame>
  );
}
