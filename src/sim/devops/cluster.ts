/**
 * Kubernetes cluster visualizer for catalog-svc: Deployment -> ReplicaSet -> Pods, a Service that
 * selects pods by label, and an Ingress that routes shop.shopstack.example/catalog to the Service.
 * One tick is a few seconds of controller work. Teaching model of the reconcile loop.
 */

export interface ClusterSpec {
  replicas: number;
  podLabelApp: string;
  imageTag: string;
  cpuRequestM: number;
  containerPort: number;
  serviceSelectorApp: string;
  serviceTargetPort: number;
  ingressPath: string;
}

export const DEFAULT_CLUSTER_SPEC: ClusterSpec = {
  replicas: 3,
  podLabelApp: 'catalog',
  imageTag: 'v1',
  cpuRequestM: 500,
  containerPort: 8080,
  serviceSelectorApp: 'catalog',
  serviceTargetPort: 8080,
  ingressPath: '/catalog',
};

export const KNOWN_TAGS = ['v1', 'v2'];
export const NODE_NAMES = ['node-a', 'node-b', 'node-c'] as const;
export const NODE_CPU_M = 2000;
/** CPU already reserved on each node by system pods. */
export const SYSTEM_RESERVED_M = 300;
export const INGRESS_IP = '203.0.113.20';
export const CLIENT_IP = '198.51.100.42';
export const HOSTNAME = 'shop.shopstack.example';
/** The app always listens here, whatever the manifests say. */
export const APP_LISTEN_PORT = 8080;

export type Phase =
  'Pending' | 'ContainerCreating' | 'Running' | 'ImagePullBackOff' | 'Terminating';

export interface Pod {
  name: string;
  template: string;
  node: string | null;
  ip: string | null;
  phase: Phase;
  ready: boolean;
  age: number;
  labels: { app: string };
  imageTag: string;
  cpuRequestM: number;
}

export interface ClusterState {
  tick: number;
  spec: ClusterSpec;
  pods: Pod[];
  counter: number;
  ipCounter: Record<string, number>;
  events: string[];
  rr: number;
}

export function templateHash(spec: ClusterSpec): string {
  return `${spec.podLabelApp}-${spec.imageTag}-${spec.cpuRequestM}-${spec.containerPort}`;
}

const SUBNET: Record<string, string> = {
  'node-a': '10.60.4',
  'node-b': '10.60.5',
  'node-c': '10.60.6',
};

export function initCluster(spec: ClusterSpec = DEFAULT_CLUSTER_SPEC): ClusterState {
  let s: ClusterState = { tick: 0, spec, pods: [], counter: 0, ipCounter: {}, events: [], rr: 0 };
  // Start from a settled cluster.
  for (let i = 0; i < 6; i++) s = tickCluster(s);
  return { ...s, events: ['Cluster ready.'], tick: 0 };
}

function shortHash(t: string): string {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16).slice(0, 6);
}

function podSuffix(n: number): string {
  const chars = 'bcdfghjklmnpqrstvwxz2456789';
  let out = '';
  let x = n * 7919 + 13;
  for (let i = 0; i < 5; i++) {
    out += chars[x % chars.length];
    x = Math.floor(x / chars.length) + 31 * (i + 1);
  }
  return out;
}

function freeCpu(s: ClusterState, node: string): number {
  return (
    NODE_CPU_M -
    SYSTEM_RESERVED_M -
    s.pods
      .filter((p) => p.node === node && p.phase !== 'Terminating')
      .reduce((a, p) => a + p.cpuRequestM, 0)
  );
}

export function selects(selectorApp: string, pod: Pod): boolean {
  return pod.labels.app === selectorApp;
}

export function endpoints(s: ClusterState): Pod[] {
  return s.pods.filter(
    (p) => p.ready && p.phase === 'Running' && selects(s.spec.serviceSelectorApp, p),
  );
}

export function setSpec(s: ClusterState, spec: ClusterSpec): ClusterState {
  const changes: string[] = [];
  const keys = Object.keys(spec) as (keyof ClusterSpec)[];
  for (const k of keys)
    if (spec[k] !== s.spec[k]) changes.push(`${k}: ${String(s.spec[k])} -> ${String(spec[k])}`);
  return {
    ...s,
    spec,
    events: [
      ...s.events,
      ...(changes.length ? [`kubectl apply: ${changes.join(', ')}`] : []),
    ].slice(-30),
  };
}

export function deletePod(s: ClusterState, name: string): ClusterState {
  return {
    ...s,
    pods: s.pods.map((p) =>
      p.name === name ? { ...p, phase: 'Terminating' as Phase, ready: false } : p,
    ),
    events: [...s.events, `kubectl delete pod ${name}`].slice(-30),
  };
}

/** One pass of the Deployment, scheduler and kubelet control loops. */
export function tickCluster(prev: ClusterState): ClusterState {
  const s: ClusterState = {
    ...prev,
    tick: prev.tick + 1,
    pods: prev.pods.map((p) => ({ ...p })),
    ipCounter: { ...prev.ipCounter },
    events: [...prev.events],
  };
  const ev = (e: string) => s.events.push(`[t${s.tick}] ${e}`);
  const tpl = templateHash(s.spec);

  // Remove pods that finished terminating.
  s.pods = s.pods.filter((p) => {
    if (p.phase === 'Terminating') {
      ev(`pod ${p.name} deleted`);
      return false;
    }
    return true;
  });

  // Kubelet: advance pod lifecycles.
  for (const p of s.pods) {
    p.age++;
    if (p.phase === 'ContainerCreating') {
      if (!KNOWN_TAGS.includes(p.imageTag)) {
        p.phase = 'ImagePullBackOff';
        ev(`pod ${p.name}: Failed to pull image "shopstack/catalog-svc:${p.imageTag}": not found`);
      } else {
        p.phase = 'Running';
        ev(`pod ${p.name} Running`);
      }
    } else if (p.phase === 'Running' && !p.ready) {
      // Readiness probe hits the containerPort; the app only answers on APP_LISTEN_PORT.
      if (p.age >= 2 && s.spec.containerPort === APP_LISTEN_PORT) {
        p.ready = true;
        ev(`pod ${p.name} Ready`);
      }
    }
  }

  // Deployment controller: rolling update with maxSurge 1, maxUnavailable 0.
  const current = s.pods.filter((p) => p.template === tpl);
  const old = s.pods.filter((p) => p.template !== tpl);
  const want = Math.max(0, s.spec.replicas);
  if (current.length > want) {
    const extra = [...current]
      .sort((a, b) => Number(a.ready) - Number(b.ready) || a.age - b.age)
      .slice(0, current.length - want);
    for (const p of extra) {
      p.phase = 'Terminating';
      p.ready = false;
      ev(`scaled down: pod ${p.name} terminating`);
    }
  }
  if (old.length > 0) {
    const readyTotal = s.pods.filter((p) => p.ready && p.phase !== 'Terminating').length;
    const victim = [...old]
      .filter((p) => p.phase !== 'Terminating')
      .sort((a, b) => Number(a.ready) - Number(b.ready))[0];
    // maxUnavailable 0: only remove a Ready old pod if enough Ready pods remain.
    if (victim && (!victim.ready || readyTotal - 1 >= want)) {
      victim.phase = 'Terminating';
      victim.ready = false;
      ev(`rolling update: old pod ${victim.name} terminating`);
    } else if (current.some((p) => p.phase === 'ImagePullBackOff') && s.tick % 3 === 0) {
      ev('rollout stuck: new pods never became Ready, so the old pods keep serving');
    }
  }
  const alive = s.pods.filter((p) => p.phase !== 'Terminating');
  const currentAlive = alive.filter((p) => p.template === tpl).length;
  const surge = old.length > 0 ? 1 : 0;
  const budget = Math.max(0, want + surge - alive.length);
  const toCreate = Math.min(budget, want - currentAlive);
  for (let i = 0; i < toCreate; i++) {
    s.counter++;
    const name = `catalog-svc-${shortHash(tpl)}-${podSuffix(s.counter)}`;
    s.pods.push({
      name,
      template: tpl,
      node: null,
      ip: null,
      phase: 'Pending',
      ready: false,
      age: 0,
      labels: { app: s.spec.podLabelApp },
      imageTag: s.spec.imageTag,
      cpuRequestM: s.spec.cpuRequestM,
    });
    ev(`created pod ${name}`);
  }

  // Scheduler: place pending pods on the node with the most free CPU.
  for (const p of s.pods.filter((x) => x.phase === 'Pending')) {
    const candidates = NODE_NAMES.map((n) => ({ n, free: freeCpu(s, n) })).filter(
      (c) => c.free >= p.cpuRequestM,
    );
    candidates.sort((a, b) => b.free - a.free || a.n.localeCompare(b.n));
    const pick = candidates[0];
    if (!pick) {
      if (p.age === 0 || p.age % 3 === 0)
        ev(`pod ${p.name} Pending: 0/3 nodes are available: 3 Insufficient cpu`);
      continue;
    }
    const next = (s.ipCounter[pick.n] ?? 9) + 1;
    s.ipCounter[pick.n] = next;
    p.node = pick.n;
    p.ip = `${SUBNET[pick.n]}.${next}`;
    p.phase = 'ContainerCreating';
    p.age = 0;
    ev(`scheduled ${p.name} on ${pick.n} (${p.ip})`);
  }

  s.events = s.events.slice(-30);
  return s;
}

export interface TraceHop {
  from: string;
  to: string;
  note: string;
  ok: boolean;
}

export interface RequestTrace {
  status: number;
  summary: string;
  hops: TraceHop[];
  pod?: string;
}

/** Follows one request (GET /catalog, Host: shop.shopstack.example) through the cluster. */
export function traceRequest(
  s: ClusterState,
  path = '/catalog',
): { trace: RequestTrace; state: ClusterState } {
  const hops: TraceHop[] = [
    {
      from: `client ${CLIENT_IP}`,
      to: `ingress ${INGRESS_IP}`,
      note: `GET ${path} Host: ${HOSTNAME}`,
      ok: true,
    },
  ];
  if (!path.startsWith(s.spec.ingressPath)) {
    return {
      state: s,
      trace: {
        status: 404,
        summary: `404 Not Found: no Ingress rule matches ${path} (the rule is ${s.spec.ingressPath}).`,
        hops: [
          ...hops,
          { from: 'ingress', to: '(no rule)', note: '404 default backend', ok: false },
        ],
      },
    };
  }
  hops.push({
    from: 'ingress',
    to: 'Service catalog-svc:80',
    note: `rule ${HOSTNAME}${s.spec.ingressPath}`,
    ok: true,
  });
  const eps = endpoints(s);
  if (eps.length === 0) {
    const matching = s.pods.filter((p) => selects(s.spec.serviceSelectorApp, p)).length;
    const why =
      matching === 0
        ? `the selector app=${s.spec.serviceSelectorApp} matches no pods (pods are labelled app=${s.spec.podLabelApp})`
        : 'no matching pod is Ready';
    return {
      state: s,
      trace: {
        status: 503,
        summary: `503 Service Unavailable: the Service has no endpoints because ${why}.`,
        hops: [...hops, { from: 'Service', to: '(no endpoints)', note: why, ok: false }],
      },
    };
  }
  const pod = eps[s.rr % eps.length] as Pod;
  const next = { ...s, rr: s.rr + 1 };
  hops.push({
    from: 'Service',
    to: `pod ${pod.name} ${pod.ip}:${s.spec.serviceTargetPort}`,
    note: `${eps.length} endpoint(s), picked one`,
    ok: true,
  });
  if (s.spec.serviceTargetPort !== APP_LISTEN_PORT) {
    return {
      state: next,
      trace: {
        status: 502,
        summary: `502 Bad Gateway: connection refused on ${pod.ip}:${s.spec.serviceTargetPort}. The app listens on ${APP_LISTEN_PORT}, so targetPort is wrong.`,
        hops: [...hops, { from: 'pod', to: 'container', note: 'connection refused', ok: false }],
        pod: pod.name,
      },
    };
  }
  hops.push({
    from: 'pod',
    to: 'catalog-svc container',
    note: `listening on ${APP_LISTEN_PORT}`,
    ok: true,
  });
  return {
    state: next,
    trace: {
      status: 200,
      summary: `200 OK from ${pod.name} (${pod.ip}) on ${pod.node}.`,
      hops,
      pod: pod.name,
    },
  };
}

export function clusterSummary(s: ClusterState) {
  const live = s.pods.filter((p) => p.phase !== 'Terminating');
  return {
    desired: s.spec.replicas,
    current: live.filter((p) => p.template === templateHash(s.spec)).length,
    ready: live.filter((p) => p.ready).length,
    endpoints: endpoints(s).length,
    pending: live.filter((p) => p.phase === 'Pending').length,
    failing: live.filter((p) => p.phase === 'ImagePullBackOff').length,
  };
}
