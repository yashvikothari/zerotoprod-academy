import { useMemo, useState } from 'react';
import { ScrollArea } from '../../ui/ScrollArea';
import { CheckCircle2, XCircle } from 'lucide-react';
import {
  decodeBase64,
  editConfigMap,
  encodeBase64,
  initConfig,
  rolloutRestart,
  simulateDrain,
  simulateHpa,
  waitConfig,
  type HpaConfig,
  type PdbConfig,
} from '../../sim/devops/hpaPdb';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Button } from '../../ui/Button';
import { cn } from '../../ui/cn';
import type { WidgetProps } from '../types';
import { LineChart, Stat } from '../common/charts';
import { Segmented, Slider } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_SCALING_STATE, scalingStateSchema, type ScalingState } from './states';

type Tab = 'hpa' | 'pdb' | 'config';
const SAMPLE_SECRET = encodeBase64('EXAMPLE-NOT-A-SECRET-001');

export default function ScalingLab({ onInteract }: WidgetProps) {
  const [st, setSt, reset] = useWidgetState<ScalingState>(
    'scaling-lab',
    scalingStateSchema,
    DEFAULT_SCALING_STATE,
  );
  const [tab, setTab] = useState<Tab>('hpa');
  const hpa = useMemo(() => simulateHpa(st.hpa), [st.hpa]);
  const drain = useMemo(() => {
    const pdbCfg: PdbConfig = {
      replicas: st.pdb.replicas,
      budget: { kind: st.pdb.kind, value: st.pdb.value },
      replacementTicks: 2,
    };
    return simulateDrain(pdbCfg);
  }, [st.pdb]);
  const [cfg, setCfg] = useState(() => initConfig('off'));
  const [secretInput, setSecretInput] = useState(SAMPLE_SECRET);
  const decoded = decodeBase64(secretInput);

  const setHpa = (patch: Partial<HpaConfig>) => {
    setSt({ ...st, hpa: { ...st.hpa, ...patch } });
    onInteract();
  };
  const setPdb = (patch: Partial<ScalingState['pdb']>) => {
    setSt({ ...st, pdb: { ...st.pdb, ...patch } });
    onInteract();
  };
  const x = hpa.ticks.map((t) => (t.tick * 15) / 60);
  const tabs: { id: Tab; label: string }[] = [
    { id: 'hpa', label: 'Autoscaling (HPA)' },
    { id: 'pdb', label: 'Node drain (PDB)' },
    { id: 'config', label: 'ConfigMaps & Secrets' },
  ];

  return (
    <WidgetFrame
      title="Scaling & Disruption Lab"
      state={st}
      schema={scalingStateSchema}
      onApply={(s) => {
        setSt(s);
        onInteract();
      }}
      onReset={() => {
        reset();
        setCfg(initConfig('off'));
      }}
      liveSummary={
        tab === 'hpa'
          ? `HPA peaks at ${hpa.peakReplicas} replicas. Up to ${hpa.maxDroppedPct}% of requests are over capacity during ${hpa.ticksSaturated} sync periods.`
          : tab === 'pdb'
            ? `Drain ${drain.completed ? `completes after ${drain.ticks} steps` : 'is blocked by the PodDisruptionBudget'}.`
            : `ConfigMap value ${cfg.configMapValue}; env var in pod ${cfg.envValue}; mounted file ${cfg.fileValue}.`
      }
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>
            HPA uses the documented formula, a 10% tolerance, a scale-down stabilization window and
            the default scale-up limit (double, or +4 pods, per 15 s). Custom behavior policies are
            not modelled.
          </li>
          <li>
            CPU per request is constant and pods cannot use more than their request, so load above
            capacity is dropped. Real pods slow down first.
          </li>
          <li>
            The drain places pods on three nodes and starts each replacement as soon as a pod is
            evicted. Scheduling delays are a fixed 2 steps.
          </li>
        </ul>
      }
    >
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="Lab sections"
          className="flex flex-wrap gap-1 border-b border-border"
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              id={`scaling-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`scaling-panel-${t.id}`}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'min-h-11 rounded-t-lg px-3 text-sm font-medium',
                tab === t.id
                  ? 'border-b-2 border-accent text-accent'
                  : 'text-muted hover:text-text',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'hpa' && (
          <div
            role="tabpanel"
            id="scaling-panel-hpa"
            aria-labelledby="scaling-tab-hpa"
            className="space-y-4"
          >
            <div className="grid gap-4 md:grid-cols-2">
              <Segmented
                label="Traffic"
                value={st.hpa.traffic}
                options={[
                  { value: 'steady', label: 'Steady' },
                  { value: 'morning-ramp', label: 'Morning ramp' },
                  { value: 'flash-sale', label: 'Flash sale' },
                ]}
                onChange={(traffic) => setHpa({ traffic })}
              />
              <Slider
                label="Target CPU utilization"
                value={st.hpa.targetCpuPct}
                min={20}
                max={95}
                step={5}
                format={(v) => `${v}%`}
                onChange={(v) => setHpa({ targetCpuPct: v })}
              />
              <Slider
                label="minReplicas"
                value={st.hpa.minReplicas}
                min={1}
                max={10}
                format={String}
                onChange={(v) =>
                  setHpa({ minReplicas: v, maxReplicas: Math.max(v, st.hpa.maxReplicas) })
                }
              />
              <Slider
                label="maxReplicas"
                value={st.hpa.maxReplicas}
                min={st.hpa.minReplicas}
                max={30}
                format={String}
                onChange={(v) => setHpa({ maxReplicas: v })}
              />
              <Slider
                label="Pod startup time"
                value={st.hpa.startupTicks}
                min={0}
                max={20}
                format={(v) => `${v * 15} s`}
                onChange={(v) => setHpa({ startupTicks: v })}
              />
              <Slider
                label="Scale-down stabilization window"
                value={st.hpa.stabilizationTicks}
                min={1}
                max={40}
                format={(v) => `${v * 15} s`}
                onChange={(v) => setHpa({ stabilizationTicks: v })}
              />
            </div>
            <p className="rounded-lg bg-surface-2 p-2 font-mono text-xs">
              desiredReplicas = ceil(currentReplicas x currentCPU / targetCPU), no change within
              ±10%
            </p>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Peak replicas" value={hpa.peakReplicas} />
              <Stat
                label="Hit maxReplicas"
                value={hpa.hitMax ? 'Yes' : 'No'}
                tone={hpa.hitMax ? 'warning' : undefined}
              />
              <Stat
                label="Worst overload"
                value={`${hpa.maxDroppedPct}%`}
                tone={hpa.maxDroppedPct > 0 ? 'danger' : 'success'}
              />
              <Stat
                label="Minutes overloaded"
                value={((hpa.ticksSaturated * 15) / 60).toFixed(2)}
              />
            </dl>
            <LineChart
              title="Replicas and load"
              x={x}
              xLabel="minute"
              yLabel="pods / CPU %"
              format={(v) => String(Math.round(v))}
              series={[
                {
                  name: 'Replicas (desired)',
                  values: hpa.ticks.map((t) => t.replicas),
                  color: 'var(--accent)',
                },
                {
                  name: 'Ready replicas',
                  values: hpa.ticks.map((t) => t.readyReplicas),
                  color: 'var(--success)',
                },
                {
                  name: 'CPU utilization % / 10',
                  values: hpa.ticks.map((t) => t.utilizationPct / 10),
                  color: 'var(--warning)',
                },
                {
                  name: 'Overloaded % / 10',
                  values: hpa.ticks.map((t) => t.droppedPct / 10),
                  color: 'var(--danger)',
                  area: true,
                },
              ]}
              summary={`Replicas go from ${st.hpa.minReplicas} up to ${hpa.peakReplicas}. New pods take ${st.hpa.startupTicks * 15} seconds to become ready.`}
              tableEvery={8}
            />
          </div>
        )}

        {tab === 'pdb' && (
          <div
            role="tabpanel"
            id="scaling-panel-pdb"
            aria-labelledby="scaling-tab-pdb"
            className="space-y-4"
          >
            <p className="text-sm">
              You run <code>kubectl drain node-b</code> to patch the node. Pods are evicted one at a
              time, and each eviction must respect the PodDisruptionBudget of catalog-svc.
            </p>
            <div className="grid gap-4 md:grid-cols-3">
              <Slider
                label="replicas"
                value={st.pdb.replicas}
                min={1}
                max={6}
                format={String}
                onChange={(v) => setPdb({ replicas: v })}
              />
              <Segmented
                label="Budget type"
                value={st.pdb.kind}
                options={[
                  { value: 'minAvailable', label: 'minAvailable' },
                  { value: 'maxUnavailable', label: 'maxUnavailable' },
                ]}
                onChange={(kind) => setPdb({ kind })}
              />
              <Slider
                label={st.pdb.kind}
                value={st.pdb.value}
                min={0}
                max={6}
                format={String}
                onChange={(v) => setPdb({ value: v })}
              />
            </div>
            <p
              className={cn(
                'flex items-center gap-2 font-semibold',
                drain.completed ? 'text-success' : 'text-danger',
              )}
            >
              {drain.completed ? (
                <CheckCircle2 size={18} aria-hidden="true" />
              ) : (
                <XCircle size={18} aria-hidden="true" />
              )}
              {drain.completed
                ? `node-b drained in ${drain.ticks} steps. Healthy pods never dropped below ${drain.minHealthy}.`
                : 'Drain is stuck: the budget never allows an eviction.'}
            </p>
            <ScrollArea label="Drain log" className="max-h-64 rounded-lg bg-bg p-2">
              <ol className="space-y-1 font-mono text-xs">
                {drain.steps.slice(0, 20).map((d, i) => (
                  <li
                    key={i}
                    className={
                      d.kind === 'blocked'
                        ? 'text-danger'
                        : d.kind === 'evict'
                          ? 'text-warning'
                          : 'text-success'
                    }
                  >
                    step {d.tick}: {d.message}
                  </li>
                ))}
                {drain.steps.length > 20 && (
                  <li className="text-muted">… {drain.steps.length - 20} more lines</li>
                )}
              </ol>
            </ScrollArea>
          </div>
        )}

        {tab === 'config' && (
          <div
            role="tabpanel"
            id="scaling-panel-config"
            aria-labelledby="scaling-tab-config"
            className="space-y-4"
          >
            <div className="rounded-lg border border-border p-3">
              <p className="text-sm font-semibold">ConfigMap catalog-flags: SEARCH_V2</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() => {
                    setCfg(editConfigMap(cfg, cfg.configMapValue === 'on' ? 'off' : 'on'));
                    onInteract();
                  }}
                >
                  kubectl edit: set to {cfg.configMapValue === 'on' ? 'off' : 'on'}
                </Button>
                <Button size="sm" onClick={() => setCfg(waitConfig(cfg, 30))}>
                  Wait 30 s
                </Button>
                <Button size="sm" variant="primary" onClick={() => setCfg(rolloutRestart(cfg))}>
                  kubectl rollout restart
                </Button>
              </div>
              <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <Stat label="ConfigMap in the API" value={cfg.configMapValue} />
                <Stat
                  label="Env var in running pods"
                  value={cfg.envValue}
                  tone={cfg.envValue !== cfg.configMapValue ? 'warning' : 'success'}
                />
                <Stat
                  label="Mounted file in pods"
                  value={`${cfg.fileValue}${cfg.fileSyncIn !== null ? ` (updates in ~${cfg.fileSyncIn}s)` : ''}`}
                  tone={cfg.fileValue !== cfg.configMapValue ? 'warning' : 'success'}
                />
              </dl>
              <p className="mt-2 text-xs text-muted">
                Env vars are read once when the container starts. Mounted files are refreshed by the
                kubelet after a delay, but the app must re-read them. Restarts so far:{' '}
                {cfg.restarts}.
              </p>
            </div>
            <div className="rounded-lg border border-border p-3">
              <label htmlFor="secret-b64" className="text-sm font-semibold">
                Secret data (base64), as stored in the Secret object
              </label>
              <input
                id="secret-b64"
                value={secretInput}
                onChange={(e) => setSecretInput(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-lg border border-border-strong bg-bg px-3 font-mono text-sm"
              />
              <p className="mt-2 text-sm">
                Decoded: <code>{decoded ?? 'not valid base64'}</code>
              </p>
              <p className="mt-1 text-xs text-muted">
                Anyone who can read the Secret can decode it instantly. Base64 is an encoding, not
                encryption. Protect Secrets with RBAC and enable encryption at rest (covered in
                Cloud Security).
              </p>
            </div>
          </div>
        )}
      </div>
    </WidgetFrame>
  );
}
