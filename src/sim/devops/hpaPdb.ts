/**
 * Horizontal Pod Autoscaler and PodDisruptionBudget lab for catalog-svc.
 * HPA: desired = ceil(current x currentUtilization / target), with a 10% tolerance, a scale-down
 * stabilization window, and pods that need time to start. One tick is 15 seconds (the HPA sync period).
 */

export type TrafficPreset = 'steady' | 'morning-ramp' | 'flash-sale';

export interface HpaConfig {
  minReplicas: number;
  maxReplicas: number;
  targetCpuPct: number;
  cpuRequestM: number;
  /** CPU used per request per second, in millicores. */
  cpuPerRpsM: number;
  traffic: TrafficPreset;
  /** Ticks a new pod needs before it takes traffic. */
  startupTicks: number;
  /** Scale-down stabilization window in ticks (default 300 s = 20 ticks). */
  stabilizationTicks: number;
  ticks: number;
}

export const DEFAULT_HPA_CONFIG: HpaConfig = {
  minReplicas: 2,
  maxReplicas: 10,
  targetCpuPct: 60,
  cpuRequestM: 500,
  cpuPerRpsM: 2,
  traffic: 'flash-sale',
  startupTicks: 4,
  stabilizationTicks: 20,
  ticks: 120,
};

export const TOLERANCE = 0.1;

export function trafficAt(preset: TrafficPreset, tick: number): number {
  switch (preset) {
    case 'steady':
      return 300;
    case 'morning-ramp':
      return Math.round(150 + Math.min(1, Math.max(0, (tick - 10) / 60)) * 850);
    case 'flash-sale':
      return tick >= 20 && tick < 60 ? 1600 : 300;
  }
}

/** The HPA formula from the Kubernetes docs, including the tolerance band. */
export function hpaDesired(current: number, utilizationPct: number, targetPct: number): number {
  const ratio = utilizationPct / targetPct;
  if (Math.abs(ratio - 1) <= TOLERANCE) return current;
  return Math.ceil(current * ratio);
}

export interface HpaTick {
  tick: number;
  rps: number;
  replicas: number;
  readyReplicas: number;
  utilizationPct: number;
  recommended: number;
  droppedPct: number;
}

export interface HpaResult {
  ticks: HpaTick[];
  peakReplicas: number;
  maxDroppedPct: number;
  ticksSaturated: number;
  hitMax: boolean;
}

export function simulateHpa(c: HpaConfig): HpaResult {
  const min = Math.max(1, c.minReplicas);
  const max = Math.max(min, c.maxReplicas);
  let replicas = min;
  /** Start tick of each pod; pods are ready after startupTicks. */
  let pods: number[] = Array.from({ length: replicas }, () => -c.startupTicks);
  const history: number[] = [];
  const out: HpaTick[] = [];
  for (let tick = 0; tick < c.ticks; tick++) {
    const rps = trafficAt(c.traffic, tick);
    const ready = pods.filter((start) => tick - start >= c.startupTicks).length;
    const demand = rps * c.cpuPerRpsM;
    const capacity = ready * c.cpuRequestM;
    // Pods cannot use more than 100% of their request in this model (request = limit).
    const utilizationPct = ready ? Math.min(100, (100 * demand) / (ready * c.cpuRequestM)) : 100;
    // Like the real HPA, pods that are still starting count as 0% busy, which damps overshoot.
    const formulaUtil = (100 * demand) / (replicas * c.cpuRequestM);
    const droppedPct = demand > 0 && demand > capacity ? 100 * (1 - capacity / demand) : 0;
    const raw = hpaDesired(replicas, formulaUtil, c.targetCpuPct);
    history.push(raw);
    let desired = raw;
    if (raw < replicas) {
      // Scale down only to the highest recommendation within the stabilization window.
      desired = Math.max(...history.slice(-Math.max(1, c.stabilizationTicks)));
    } else {
      // Default scale-up policy: at most double, or +4 pods, per sync.
      desired = Math.min(raw, Math.max(replicas * 2, replicas + 4));
    }
    desired = Math.min(max, Math.max(min, desired));
    if (desired > replicas)
      pods = [...pods, ...Array.from({ length: desired - replicas }, () => tick)];
    if (desired < replicas) pods = pods.slice(0, desired);
    replicas = desired;
    out.push({
      tick,
      rps,
      replicas,
      readyReplicas: ready,
      utilizationPct: Math.round(utilizationPct),
      recommended: raw,
      droppedPct: Math.round(droppedPct * 10) / 10,
    });
  }
  return {
    ticks: out,
    peakReplicas: Math.max(...out.map((t) => t.replicas)),
    maxDroppedPct: Math.max(...out.map((t) => t.droppedPct)),
    ticksSaturated: out.filter((t) => t.droppedPct > 0).length,
    hitMax: out.some((t) => t.replicas === max && t.recommended > max),
  };
}

/* ---------- PodDisruptionBudget and node drain ---------- */

export interface PdbConfig {
  replicas: number;
  budget: { kind: 'minAvailable'; value: number } | { kind: 'maxUnavailable'; value: number };
  /** Ticks a replacement pod needs before it is healthy. */
  replacementTicks: number;
}

export interface DrainPod {
  name: string;
  node: string;
  healthy: boolean;
  readyAt: number;
}

export interface DrainStep {
  tick: number;
  message: string;
  kind: 'evict' | 'blocked' | 'ready' | 'done';
}

export interface DrainResult {
  steps: DrainStep[];
  completed: boolean;
  ticks: number;
  minHealthy: number;
}

export function allowedDisruptions(c: PdbConfig, healthy: number): number {
  if (c.budget.kind === 'minAvailable') return Math.max(0, healthy - c.budget.value);
  const unhealthy = c.replicas - healthy;
  return Math.max(0, c.budget.value - unhealthy);
}

/** Simulates `kubectl drain node-b`: evict pods one at a time, respecting the PDB. */
export function simulateDrain(c: PdbConfig, maxTicks = 30): DrainResult {
  // Pods are spread across nodes, starting with node-b: b, a, c, b, a, c...
  const spread = ['node-b', 'node-a', 'node-c'];
  let pods: DrainPod[] = Array.from({ length: c.replicas }, (_, i) => ({
    name: `catalog-svc-${i + 1}`,
    node: spread[i % 3] ?? 'node-a',
    healthy: true,
    readyAt: 0,
  }));

  const steps: DrainStep[] = [];
  let minHealthy = c.replicas;
  let counter = c.replicas;
  for (let tick = 1; tick <= maxTicks; tick++) {
    for (const p of pods) {
      if (!p.healthy && p.readyAt <= tick) {
        p.healthy = true;
        steps.push({ tick, kind: 'ready', message: `${p.name} on ${p.node} is Ready` });
      }
    }
    const onB = pods.filter((p) => p.node === 'node-b');
    if (onB.length === 0) {
      steps.push({ tick, kind: 'done', message: 'node/node-b drained' });
      return { steps, completed: true, ticks: tick, minHealthy };
    }
    const healthy = pods.filter((p) => p.healthy).length;
    const allowed = allowedDisruptions(c, healthy);
    const victim = onB[0] as DrainPod;
    if (allowed <= 0) {
      steps.push({
        tick,
        kind: 'blocked',
        message: `error when evicting pod "${victim.name}": Cannot evict pod as it would violate the pod's disruption budget (healthy ${healthy}, allowed disruptions 0)`,
      });
      continue;
    }
    pods = pods.filter((p) => p !== victim);
    counter++;
    // The replacement lands on whichever remaining node has fewer pods (node-b is cordoned).
    const countOn = (n: string) => pods.filter((p) => p.node === n).length;
    const target = countOn('node-a') <= countOn('node-c') ? 'node-a' : 'node-c';
    pods.push({
      name: `catalog-svc-${counter}`,
      node: target,
      healthy: false,
      readyAt: tick + c.replacementTicks,
    });
    minHealthy = Math.min(minHealthy, pods.filter((p) => p.healthy).length);
    steps.push({
      tick,
      kind: 'evict',
      message: `evicting pod ${victim.name} (allowed disruptions ${allowed}); ReplicaSet creates a replacement`,
    });
  }
  return { steps, completed: false, ticks: maxTicks, minHealthy };
}

/* ---------- ConfigMap and Secret behaviour ---------- */

export interface ConfigState {
  configMapValue: string;
  envValue: string;
  fileValue: string;
  /** Seconds until the kubelet refreshes the mounted file (projected volume sync, about 60 s). */
  fileSyncIn: number | null;
  restarts: number;
}

export function initConfig(value = 'off'): ConfigState {
  return {
    configMapValue: value,
    envValue: value,
    fileValue: value,
    fileSyncIn: null,
    restarts: 0,
  };
}

export function editConfigMap(s: ConfigState, value: string): ConfigState {
  return { ...s, configMapValue: value, fileSyncIn: value === s.fileValue ? null : 60 };
}

export function waitConfig(s: ConfigState, seconds: number): ConfigState {
  if (s.fileSyncIn === null) return s;
  const left = s.fileSyncIn - seconds;
  return left <= 0
    ? { ...s, fileValue: s.configMapValue, fileSyncIn: null }
    : { ...s, fileSyncIn: left };
}

export function rolloutRestart(s: ConfigState): ConfigState {
  return {
    ...s,
    envValue: s.configMapValue,
    fileValue: s.configMapValue,
    fileSyncIn: null,
    restarts: s.restarts + 1,
  };
}

/** base64 helpers that work in browsers and Node without Buffer. */
export function encodeBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

export function decodeBase64(b64: string): string | null {
  try {
    const bin = atob(b64.trim());
    return new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0)));
  } catch {
    return null;
  }
}
