/**
 * Helm + GitOps drift simulator. A tiny Helm-like renderer turns chart templates and values into
 * desired manifests; a GitOps controller (modelled on Argo CD) compares them with the live cluster
 * and syncs according to its policy. Only {{ .Values.x }}, {{ .Release.Name }} and `default` are supported.
 */

export type Manifest = Record<string, string>;
export type Manifests = Record<string, Manifest>;

export interface Chart {
  name: string;
  templates: Record<string, Record<string, string>>;
}

export type Values = { [key: string]: string | number | boolean | Values };

export interface SyncPolicy {
  automated: boolean;
  selfHeal: boolean;
  prune: boolean;
}

export interface GitOpsState {
  release: string;
  chart: Chart;
  baseValues: Values;
  envValues: Values;
  commit: number;
  syncedCommit: number;
  live: Manifests;
  policy: SyncPolicy;
  minute: number;
  log: { minute: number; text: string; tone: 'ok' | 'warn' | 'muted' }[];
}

export const RECONCILE_EVERY_MIN = 3;

export const CATALOG_CHART: Chart = {
  name: 'catalog-svc',
  templates: {
    'Deployment/catalog-svc': {
      'spec.replicas': '{{ .Values.replicaCount }}',
      'spec.template.spec.containers[0].image': 'shopstack/catalog-svc:{{ .Values.image.tag }}',
      'spec.template.spec.containers[0].resources.requests.cpu':
        '{{ .Values.resources.cpu | default "250m" }}',
      'metadata.labels.release': '{{ .Release.Name }}',
    },
    'Service/catalog-svc': {
      'spec.ports[0].port': '80',
      'spec.ports[0].targetPort': '8080',
      'spec.selector.app': 'catalog',
    },
    'ConfigMap/catalog-flags': {
      'data.SEARCH_V2': '{{ .Values.flags.searchV2 }}',
    },
  },
};

export const BASE_VALUES: Values = {
  replicaCount: 2,
  image: { tag: 'v1' },
  resources: {},
  flags: { searchV2: false },
};

export const PROD_VALUES: Values = {
  replicaCount: 4,
  image: { tag: 'v1' },
  resources: { cpu: '500m' },
};

export function deepMerge(a: Values, b: Values): Values {
  const out: Values = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const prev = out[k];
    out[k] = typeof v === 'object' && typeof prev === 'object' ? deepMerge(prev, v) : v;
  }
  return out;
}

function lookup(values: Values, path: string): string | number | boolean | undefined {
  let cur: Values | string | number | boolean | undefined = values;
  for (const part of path.split('.')) {
    if (typeof cur !== 'object' || cur === null) return undefined;
    cur = cur[part];
  }
  return typeof cur === 'object' ? undefined : cur;
}

export interface RenderResult {
  manifests: Manifests;
  warnings: string[];
}

export function render(chart: Chart, values: Values, release: string): RenderResult {
  const warnings: string[] = [];
  const manifests: Manifests = {};
  const expr = /\{\{\s*([^}]+?)\s*\}\}/g;
  for (const [res, fields] of Object.entries(chart.templates)) {
    const m: Manifest = {};
    for (const [field, tpl] of Object.entries(fields)) {
      m[field] = tpl.replace(expr, (_all, inner: string) => {
        const [head, ...pipes] = inner.split('|').map((x) => x.trim());
        let value: string | number | boolean | undefined;
        if (head === '.Release.Name') value = release;
        else if (head?.startsWith('.Values.'))
          value = lookup(values, head.slice('.Values.'.length));
        else warnings.push(`${res} ${field}: unsupported expression {{ ${inner} }}`);
        for (const p of pipes) {
          const d = /^default\s+"([^"]*)"$/.exec(p);
          if (d && (value === undefined || value === '')) value = d[1];
          else if (!d) warnings.push(`${res} ${field}: unsupported function "${p}"`);
        }
        if (value === undefined) {
          warnings.push(`${res} ${field}: ${head} is not set, rendered as <no value>`);
          return '<no value>';
        }
        return String(value);
      });
    }
    manifests[res] = m;
  }
  return { manifests, warnings };
}

export function desired(s: GitOpsState): Manifests {
  return render(s.chart, deepMerge(s.baseValues, s.envValues), s.release).manifests;
}

export interface DiffEntry {
  resource: string;
  field: string;
  desired: string | null;
  live: string | null;
}

export function diff(want: Manifests, live: Manifests): DiffEntry[] {
  const out: DiffEntry[] = [];
  const resources = [...new Set([...Object.keys(want), ...Object.keys(live)])].sort();
  for (const r of resources) {
    const d = want[r];
    const l = live[r];
    const fields = [...new Set([...Object.keys(d ?? {}), ...Object.keys(l ?? {})])].sort();
    for (const f of fields) {
      const dv = d ? (d[f] ?? null) : null;
      const lv = l ? (l[f] ?? null) : null;
      if (dv !== lv) out.push({ resource: r, field: f, desired: dv, live: lv });
    }
  }
  return out;
}

export type SyncStatus = 'Synced' | 'OutOfSync';

export function status(s: GitOpsState): SyncStatus {
  return diff(desired(s), s.live).length === 0 ? 'Synced' : 'OutOfSync';
}

export function initGitOps(
  policy: SyncPolicy = { automated: true, selfHeal: false, prune: false },
): GitOpsState {
  const base: GitOpsState = {
    release: 'catalog-prod',
    chart: CATALOG_CHART,
    baseValues: BASE_VALUES,
    envValues: PROD_VALUES,
    commit: 1,
    syncedCommit: 1,
    live: {},
    policy,
    minute: 0,
    log: [],
  };
  return {
    ...base,
    live: desired(base),
    log: [{ minute: 0, text: 'Application catalog-prod Synced to commit 1.', tone: 'ok' }],
  };
}

function push(s: GitOpsState, text: string, tone: 'ok' | 'warn' | 'muted' = 'muted'): GitOpsState {
  return { ...s, log: [...s.log, { minute: s.minute, text, tone }].slice(-40) };
}

/** Apply desired state to the cluster. With prune, delete live resources that are no longer in Git. */
export function sync(s: GitOpsState, prune: boolean, reason: string): GitOpsState {
  const want = desired(s);
  const live: Manifests = {};
  const orphans = Object.keys(s.live).filter((r) => !want[r]);
  for (const [r, m] of Object.entries(want)) live[r] = { ...m };
  if (!prune) for (const r of orphans) live[r] = { ...(s.live[r] as Manifest) };
  let next = push(
    { ...s, live, syncedCommit: s.commit },
    `${reason}: applied commit ${s.commit}.`,
    'ok',
  );
  if (orphans.length) {
    next = prune
      ? push(next, `Pruned ${orphans.join(', ')} (no longer in Git).`, 'ok')
      : push(
          next,
          `${orphans.join(', ')} is no longer in Git but was left running because prune is off.`,
          'warn',
        );
  }
  return next;
}

export type GitOpsAction =
  | { type: 'commit-values'; values: Values; message: string }
  | { type: 'remove-resource'; resource: string }
  | { type: 'kubectl-edit'; resource: string; field: string; value: string }
  | { type: 'set-policy'; policy: SyncPolicy }
  | { type: 'manual-sync'; prune: boolean }
  | { type: 'wait' };

export function reduceGitOps(s: GitOpsState, a: GitOpsAction): GitOpsState {
  switch (a.type) {
    case 'commit-values':
      return push(
        { ...s, envValues: a.values, commit: s.commit + 1 },
        `git push: commit ${s.commit + 1} "${a.message}".`,
      );
    case 'remove-resource': {
      const templates = { ...s.chart.templates };
      delete templates[a.resource];
      return push(
        { ...s, chart: { ...s.chart, templates }, commit: s.commit + 1 },
        `git push: commit ${s.commit + 1} removes ${a.resource} from the chart.`,
      );
    }
    case 'kubectl-edit': {
      const res = s.live[a.resource];
      if (!res) return push(s, `kubectl edit: ${a.resource} not found.`, 'warn');
      return push(
        { ...s, live: { ...s.live, [a.resource]: { ...res, [a.field]: a.value } } },
        `kubectl edit ${a.resource}: ${a.field} = ${a.value} (a manual change, not in Git).`,
        'warn',
      );
    }
    case 'set-policy':
      return push({ ...s, policy: a.policy }, `Sync policy: ${describePolicy(a.policy)}.`);
    case 'manual-sync':
      return sync(s, a.prune, 'Manual sync');
    case 'wait':
      return reconcile({ ...s, minute: s.minute + RECONCILE_EVERY_MIN });
  }
}

export function describePolicy(p: SyncPolicy): string {
  if (!p.automated) return 'manual';
  return ['automated', p.selfHeal ? 'selfHeal' : null, p.prune ? 'prune' : null]
    .filter(Boolean)
    .join(' + ');
}

/** One controller pass, run every RECONCILE_EVERY_MIN minutes. */
export function reconcile(s: GitOpsState): GitOpsState {
  const d = diff(desired(s), s.live);
  if (d.length === 0) return push(s, 'Reconcile: Synced, nothing to do.');
  const newCommit = s.commit !== s.syncedCommit;
  if (!s.policy.automated)
    return push(
      s,
      `Reconcile: OutOfSync (${d.length} difference${d.length === 1 ? '' : 's'}). Manual policy: waiting for someone to click Sync.`,
      'warn',
    );
  if (newCommit) return sync(s, s.policy.prune, 'Auto-sync (new commit)');
  const onlyOrphans = d.every((x) => x.desired === null);
  if (onlyOrphans) {
    return s.policy.prune
      ? sync(s, true, 'Auto-sync (prune)')
      : push(
          s,
          'Reconcile: OutOfSync. Resources removed from Git are still live; prune is off.',
          'warn',
        );
  }
  if (s.policy.selfHeal) return sync(s, s.policy.prune, 'Self-heal (live state drifted from Git)');
  return push(
    s,
    `Reconcile: OutOfSync. Live state drifted (${d.map((x) => x.field).join(', ')}), but selfHeal is off, so the drift stays until the next commit.`,
    'warn',
  );
}

export function toYaml(resource: string, m: Manifest | undefined): string {
  if (!m) return `# ${resource}: not present`;
  const [kind, name] = resource.split('/');
  const lines = [`kind: ${kind}`, `metadata.name: ${name}`];
  for (const [k, v] of Object.entries(m).sort(([a], [b]) => a.localeCompare(b)))
    lines.push(`${k}: ${v}`);
  return lines.join('\n');
}
