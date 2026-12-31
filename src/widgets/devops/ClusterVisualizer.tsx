import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollArea } from '../../ui/ScrollArea';
import { ArrowRight, Send, Trash2 } from 'lucide-react';
import {
  clusterSummary,
  deletePod,
  endpoints,
  initCluster,
  NODE_CPU_M,
  NODE_NAMES,
  selects,
  setSpec,
  SYSTEM_RESERVED_M,
  tickCluster,
  traceRequest,
  type ClusterSpec,
  type ClusterState,
  type RequestTrace,
} from '../../sim/devops/cluster';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { cn } from '../../ui/cn';
import type { WidgetProps } from '../types';
import { Stat } from '../common/charts';
import { Segmented, Select, Slider } from '../common/fields';
import { StepControls, useStepper } from '../common/StepControls';
import { WidgetFrame } from '../common/WidgetFrame';
import { clusterStateSchema, DEFAULT_CLUSTER_STATE } from './states';

const PHASE_TONE = {
  Running: 'success',
  Pending: 'warning',
  ContainerCreating: 'neutral',
  ImagePullBackOff: 'danger',
  Terminating: 'neutral',
} as const;

export default function ClusterVisualizer({ onInteract }: WidgetProps) {
  const [spec, setSpecState, reset] = useWidgetState<ClusterSpec>(
    'cluster-visualizer',
    clusterStateSchema,
    DEFAULT_CLUSTER_STATE,
  );
  const initial = useMemo(() => initCluster(DEFAULT_CLUSTER_STATE), []);
  const [cluster, setCluster] = useState<ClusterState>(() => setSpec(initial, spec));
  const [trace, setTrace] = useState<RequestTrace | null>(null);
  const ref = useRef(cluster);
  ref.current = cluster;

  useEffect(() => {
    setCluster((c) => (c.spec === spec ? c : setSpec(c, spec)));
  }, [spec]);

  const stepper = useStepper(() => {
    setCluster(tickCluster(ref.current));
    return true;
  }, 900);

  const update = (patch: Partial<ClusterSpec>) => {
    setSpecState({ ...spec, ...patch });
    onInteract();
  };
  const sum = clusterSummary(cluster);
  const eps = new Set(endpoints(cluster).map((p) => p.name));
  const live = cluster.pods;

  return (
    <WidgetFrame
      title="Cluster Visualizer"
      state={spec}
      schema={clusterStateSchema}
      onApply={(s) => update(s)}
      onReset={() => {
        reset();
        setCluster(initial);
        setTrace(null);
      }}
      liveSummary={`Desired ${sum.desired} pods, ${sum.ready} ready, ${sum.endpoints} Service endpoints, ${sum.pending} pending, ${sum.failing} failing.${trace ? ` Last request: ${trace.summary}` : ''}`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>
            One tick is a few seconds of controller work. Real clusters add image pull time, probe
            periods and back-off delays.
          </li>
          <li>
            Labels are reduced to one (app). The rolling update uses maxSurge 1 and maxUnavailable
            0.
          </li>
          <li>
            The scheduler only looks at CPU requests. It ignores memory, affinity, taints and
            topology spread.
          </li>
        </ul>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <fieldset className="space-y-2 rounded-lg border border-border p-2">
            <legend className="px-1 text-sm font-semibold">Deployment</legend>
            <Slider
              label="replicas"
              value={spec.replicas}
              min={0}
              max={10}
              format={String}
              onChange={(v) => update({ replicas: v })}
            />
            <Segmented
              label="pod label app"
              value={spec.podLabelApp}
              options={[
                { value: 'catalog', label: 'catalog' },
                { value: 'catalogue', label: 'catalogue' },
              ]}
              onChange={(podLabelApp) => update({ podLabelApp })}
            />
            <Select
              label="image tag"
              value={spec.imageTag}
              options={[
                { value: 'v1', label: 'v1' },
                { value: 'v2', label: 'v2' },
                { value: 'v9-typo', label: 'v9-typo (does not exist)' },
              ]}
              onChange={(imageTag) => update({ imageTag })}
            />
            <Select
              label="CPU request"
              value={String(spec.cpuRequestM)}
              options={['250', '500', '1000'].map((v) => ({ value: v, label: `${v}m` }))}
              onChange={(v) => update({ cpuRequestM: Number(v) })}
            />
          </fieldset>
          <fieldset className="space-y-2 rounded-lg border border-border p-2">
            <legend className="px-1 text-sm font-semibold">Service catalog-svc</legend>
            <Segmented
              label="selector app"
              value={spec.serviceSelectorApp}
              options={[
                { value: 'catalog', label: 'catalog' },
                { value: 'catalogue', label: 'catalogue' },
              ]}
              onChange={(serviceSelectorApp) => update({ serviceSelectorApp })}
            />
            <Segmented
              label="targetPort"
              value={String(spec.serviceTargetPort)}
              options={[
                { value: '8080', label: '8080' },
                { value: '80', label: '80' },
              ]}
              onChange={(v) => update({ serviceTargetPort: Number(v) })}
            />
          </fieldset>
          <fieldset className="space-y-2 rounded-lg border border-border p-2">
            <legend className="px-1 text-sm font-semibold">Ingress</legend>
            <p className="text-xs text-muted">Host shop.shopstack.example on 203.0.113.20</p>
            <Segmented
              label="path"
              value={spec.ingressPath}
              options={[
                { value: '/catalog', label: '/catalog' },
                { value: '/products', label: '/products' },
              ]}
              onChange={(ingressPath) => update({ ingressPath })}
            />
          </fieldset>
          <div className="space-y-2">
            <StepControls
              stepper={stepper}
              atEnd={false}
              onStep={() => setCluster(tickCluster(cluster))}
              onReset={() => setCluster(setSpec(initial, spec))}
            />
            <Button
              variant="primary"
              size="sm"
              icon={<Send size={16} aria-hidden="true" />}
              onClick={() => {
                const r = traceRequest(cluster);
                setCluster(r.state);
                setTrace(r.trace);
                onInteract();
              }}
            >
              Send GET /catalog
            </Button>
            <p className="text-xs text-muted">
              Tick {cluster.tick}. Change a setting, then press Step or Play to let the controllers
              react.
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          <Stat label="Desired" value={sum.desired} />
          <Stat label="Up to date" value={sum.current} />
          <Stat
            label="Ready"
            value={sum.ready}
            tone={sum.ready < sum.desired ? 'warning' : 'success'}
          />
          <Stat
            label="Endpoints"
            value={sum.endpoints}
            tone={sum.endpoints === 0 ? 'danger' : undefined}
          />
          <Stat label="Pending" value={sum.pending} tone={sum.pending ? 'warning' : undefined} />
          <Stat label="Failing" value={sum.failing} tone={sum.failing ? 'danger' : undefined} />
        </dl>

        <div className="grid gap-3 md:grid-cols-3">
          {NODE_NAMES.map((n) => {
            const pods = live.filter((p) => p.node === n);
            const used =
              SYSTEM_RESERVED_M +
              pods.filter((p) => p.phase !== 'Terminating').reduce((a, p) => a + p.cpuRequestM, 0);
            return (
              <section
                key={n}
                aria-label={`Node ${n}`}
                className="rounded-lg border border-border p-2"
              >
                <p className="flex justify-between text-sm font-semibold">
                  {n}
                  <span className="font-mono text-xs font-normal text-muted">
                    CPU {used}m / {NODE_CPU_M}m
                  </span>
                </p>
                <ul className="mt-2 space-y-1">
                  {pods.length === 0 && <li className="text-xs text-muted">No catalog-svc pods</li>}
                  {pods.map((p) => (
                    <li
                      key={p.name}
                      className={cn(
                        'rounded-md border px-2 py-1 text-xs',
                        eps.has(p.name) ? 'border-success' : 'border-border',
                      )}
                    >
                      <div className="flex items-center gap-1">
                        <span className="min-w-0 flex-1 truncate font-mono">{p.name}</span>
                        <button
                          type="button"
                          aria-label={`Delete pod ${p.name}`}
                          onClick={() => {
                            setCluster(deletePod(cluster, p.name));
                            onInteract();
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-surface-2"
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge tone={PHASE_TONE[p.phase]}>{p.phase}</Badge>
                        {p.ready && <Badge tone="success">Ready</Badge>}
                        <span className="font-mono">{p.ip}</span>
                        <span className="text-muted">
                          app={p.labels.app} {p.imageTag}
                        </span>
                        {selects(spec.serviceSelectorApp, p) ? null : (
                          <span className="text-warning">not selected</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        {live.some((p) => p.phase === 'Pending') && (
          <ul className="text-xs text-warning">
            {live
              .filter((p) => p.phase === 'Pending')
              .map((p) => (
                <li key={p.name}>
                  {p.name} is Pending: no node has {p.cpuRequestM}m of CPU free.
                </li>
              ))}
          </ul>
        )}

        {trace && (
          <div
            className={cn(
              'rounded-lg border p-3',
              trace.status === 200 ? 'border-success' : 'border-danger',
            )}
          >
            <p className="font-semibold">
              HTTP {trace.status} <span className="font-normal">{trace.summary}</span>
            </p>
            <ol className="mt-2 flex flex-wrap items-center gap-1 text-xs">
              {trace.hops.map((h, i) => (
                <li key={i} className="flex items-center gap-1">
                  {i > 0 && <ArrowRight size={12} aria-hidden="true" />}
                  <span
                    className={cn(
                      'rounded border px-1.5 py-0.5',
                      h.ok ? 'border-border' : 'border-danger text-danger',
                    )}
                  >
                    {h.to} <span className="text-muted">({h.note})</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}

        <div>
          <p className="mb-1 text-sm font-semibold">Events</p>
          <ScrollArea label="Cluster events" className="max-h-40 rounded-lg bg-bg p-2">
            <ol className="font-mono text-xs text-muted">
              {[...cluster.events].reverse().map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ol>
          </ScrollArea>
        </div>
      </div>
    </WidgetFrame>
  );
}
