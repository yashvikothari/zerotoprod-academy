import { useMemo, useState } from 'react';
import { ScrollArea } from '../../ui/ScrollArea';
import { Clock } from 'lucide-react';
import {
  deepMerge,
  desired,
  describePolicy,
  diff,
  initGitOps,
  reduceGitOps,
  render,
  status,
  toYaml,
  type GitOpsState,
  type Values,
} from '../../sim/devops/gitops';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import type { WidgetProps } from '../types';
import { Checkbox, Select, Slider } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import {
  DEFAULT_GITOPS_STATE,
  gitopsStateSchema,
  type GitOpsWidgetAction,
  type GitOpsWidgetState,
} from './states';

export function applyWidgetAction(s: GitOpsState, a: GitOpsWidgetAction): GitOpsState {
  switch (a.type) {
    case 'commit': {
      const values: Values = {
        replicaCount: a.replicaCount,
        image: { tag: a.imageTag },
        resources: a.cpu ? { cpu: a.cpu } : {},
        flags: { searchV2: a.searchV2 },
      };
      return reduceGitOps(s, {
        type: 'commit-values',
        values,
        message: `prod: ${a.replicaCount} replicas, ${a.imageTag}`,
      });
    }
    case 'remove-configmap':
      return reduceGitOps(s, { type: 'remove-resource', resource: 'ConfigMap/catalog-flags' });
    case 'drift-replicas':
      return reduceGitOps(s, {
        type: 'kubectl-edit',
        resource: 'Deployment/catalog-svc',
        field: 'spec.replicas',
        value: String(a.value),
      });
    case 'drift-image':
      return reduceGitOps(s, {
        type: 'kubectl-edit',
        resource: 'Deployment/catalog-svc',
        field: 'spec.template.spec.containers[0].image',
        value: `shopstack/catalog-svc:${a.value}`,
      });
    case 'policy':
      return reduceGitOps(s, {
        type: 'set-policy',
        policy: { automated: a.automated, selfHeal: a.selfHeal, prune: a.prune },
      });
    case 'sync':
      return reduceGitOps(s, { type: 'manual-sync', prune: a.prune });
    case 'wait':
      return reduceGitOps(s, { type: 'wait' });
  }
}

export function replayGitOps(w: GitOpsWidgetState): GitOpsState {
  return w.actions.reduce(applyWidgetAction, initGitOps());
}

export default function GitOpsSimulator({ onInteract }: WidgetProps) {
  const [w, setW, reset] = useWidgetState<GitOpsWidgetState>(
    'gitops-simulator',
    gitopsStateSchema,
    DEFAULT_GITOPS_STATE,
  );
  const s = useMemo(() => replayGitOps(w), [w]);
  const act = (a: GitOpsWidgetAction) => {
    setW({ actions: [...w.actions, a].slice(-200) });
    onInteract();
  };
  const merged = deepMerge(s.baseValues, s.envValues);
  const cur = {
    replicaCount: Number(merged.replicaCount ?? 2),
    imageTag: String((merged.image as Values | undefined)?.tag ?? 'v1') as 'v1' | 'v2' | 'v3',
    cpu: String((merged.resources as Values | undefined)?.cpu ?? '') as
      '' | '250m' | '500m' | '1000m',
    searchV2: Boolean((merged.flags as Values | undefined)?.searchV2),
  };
  const [draft, setDraft] = useState(cur);
  const d = diff(desired(s), s.live);
  const st = status(s);
  const warnings = render(s.chart, merged, s.release).warnings;
  const resources = [...new Set([...Object.keys(desired(s)), ...Object.keys(s.live)])].sort();

  return (
    <WidgetFrame
      title="GitOps Drift Simulator"
      state={w}
      schema={gitopsStateSchema}
      onApply={(x) => {
        setW(x);
        onInteract();
      }}
      onReset={reset}
      liveSummary={`${st}. Policy ${describePolicy(s.policy)}. ${d.length} differences between Git and the cluster.`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>
            The template engine supports only {'{{ .Values.x }}'}, {'{{ .Release.Name }}'} and the
            default function. Real Helm has conditionals, loops and many functions.
          </li>
          <li>
            The controller behaves like Argo CD: auto-sync applies new commits, selfHeal reverts
            manual changes, prune deletes resources removed from Git. Reconciliation runs every 3
            minutes.
          </li>
          <li>
            Manifests are flattened to field paths. Real diffs also ignore fields that controllers
            set themselves.
          </li>
        </ul>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={st === 'Synced' ? 'success' : 'warning'}>{st}</Badge>
          <span className="text-sm text-muted">
            Git commit {s.commit}, cluster at commit {s.syncedCommit}, minute {s.minute}
          </span>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <fieldset className="space-y-2 rounded-lg border border-border p-3">
            <legend className="px-1 text-sm font-semibold">
              1. Change values-prod.yaml in Git
            </legend>
            <Slider
              label="replicaCount"
              value={draft.replicaCount}
              min={0}
              max={10}
              format={String}
              onChange={(v) => setDraft({ ...draft, replicaCount: v })}
            />
            <Select
              label="image.tag"
              value={draft.imageTag}
              options={['v1', 'v2', 'v3'].map((v) => ({ value: v as 'v1', label: v }))}
              onChange={(imageTag) => setDraft({ ...draft, imageTag })}
            />
            <Select
              label="resources.cpu"
              value={draft.cpu}
              options={[
                { value: '', label: '(not set: chart default)' },
                { value: '250m', label: '250m' },
                { value: '500m', label: '500m' },
                { value: '1000m', label: '1000m' },
              ]}
              onChange={(cpu) => setDraft({ ...draft, cpu })}
            />
            <Checkbox
              label="flags.searchV2"
              checked={draft.searchV2}
              onChange={(searchV2) => setDraft({ ...draft, searchV2 })}
            />
            <Button size="sm" variant="primary" onClick={() => act({ type: 'commit', ...draft })}>
              git commit and push
            </Button>
            {s.chart.templates['ConfigMap/catalog-flags'] && (
              <Button size="sm" onClick={() => act({ type: 'remove-configmap' })}>
                Delete ConfigMap template from the chart
              </Button>
            )}
          </fieldset>
          <fieldset className="space-y-2 rounded-lg border border-border p-3">
            <legend className="px-1 text-sm font-semibold">2. Change the cluster by hand</legend>
            <p className="text-xs text-muted">
              Someone runs kubectl edit during an incident. Git does not know.
            </p>
            <Button
              size="sm"
              variant="danger"
              onClick={() => act({ type: 'drift-replicas', value: 8 })}
            >
              kubectl scale to 8 replicas
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => act({ type: 'drift-image', value: 'hotfix' })}
            >
              kubectl set image :hotfix
            </Button>
          </fieldset>
          <fieldset className="space-y-2 rounded-lg border border-border p-3">
            <legend className="px-1 text-sm font-semibold">3. Controller</legend>
            <Checkbox
              label="automated sync"
              checked={s.policy.automated}
              onChange={(v) => act({ type: 'policy', ...s.policy, automated: v })}
            />
            <Checkbox
              label="selfHeal"
              checked={s.policy.selfHeal}
              onChange={(v) => act({ type: 'policy', ...s.policy, selfHeal: v })}
            />
            <Checkbox
              label="prune"
              checked={s.policy.prune}
              onChange={(v) => act({ type: 'policy', ...s.policy, prune: v })}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="primary"
                icon={<Clock size={16} aria-hidden="true" />}
                onClick={() => act({ type: 'wait' })}
              >
                Wait 3 min (reconcile)
              </Button>
              <Button size="sm" onClick={() => act({ type: 'sync', prune: s.policy.prune })}>
                Sync now
              </Button>
            </div>
          </fieldset>
        </div>

        {warnings.length > 0 && (
          <ul className="text-sm text-warning">
            {warnings.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        )}

        <div>
          <p className="mb-1 text-sm font-semibold">Diff (Git → cluster)</p>
          {d.length === 0 ? (
            <p className="text-sm text-success">No differences.</p>
          ) : (
            <ScrollArea
              label="Diff between Git and the cluster"
              className="rounded-lg border border-border"
            >
              <table className="w-full text-left font-mono text-xs">
                <thead className="bg-surface-2 font-sans">
                  <tr>
                    <th scope="col" className="px-2 py-1">
                      Resource
                    </th>
                    <th scope="col" className="px-2 py-1">
                      Field
                    </th>
                    <th scope="col" className="px-2 py-1">
                      Git (desired)
                    </th>
                    <th scope="col" className="px-2 py-1">
                      Cluster (live)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {d.map((x) => (
                    <tr key={`${x.resource}${x.field}`} className="border-t border-border">
                      <td className="px-2 py-1">{x.resource}</td>
                      <td className="px-2 py-1">{x.field}</td>
                      <td className="px-2 py-1 text-success">{x.desired ?? '(absent)'}</td>
                      <td className="px-2 py-1 text-danger">{x.live ?? '(absent)'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollArea>
          )}
        </div>

        <details className="rounded-lg border border-border p-2">
          <summary className="min-h-9 cursor-pointer text-sm font-medium">
            Rendered manifests
          </summary>
          <div className="mt-2 grid gap-2 md:grid-cols-2">
            {resources.map((r) => (
              <ScrollArea key={r} label={`${r} manifest`} className="rounded bg-bg p-2">
                <pre className="text-xs">{toYaml(r, desired(s)[r])}</pre>
              </ScrollArea>
            ))}
          </div>
        </details>

        <div>
          <p className="mb-1 text-sm font-semibold">Controller log</p>
          <ScrollArea label="GitOps controller log" className="max-h-48 rounded-lg bg-bg p-2">
            <ol className="font-mono text-xs">
              {[...s.log].reverse().map((l, i) => (
                <li
                  key={i}
                  className={
                    l.tone === 'warn'
                      ? 'text-warning'
                      : l.tone === 'ok'
                        ? 'text-success'
                        : 'text-muted'
                  }
                >
                  min {l.minute}: {l.text}
                </li>
              ))}
            </ol>
          </ScrollArea>
        </div>
      </div>
    </WidgetFrame>
  );
}
