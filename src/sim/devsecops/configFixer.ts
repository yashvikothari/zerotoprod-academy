/**
 * Helm values hardening checks for a Kubernetes workload, on a small YAML subset
 * (nested "key: value" maps with two-space indentation, and "- item" lists).
 */
export interface ValuesFinding {
  id: 'HV001' | 'HV002' | 'HV003' | 'HV004' | 'HV005' | 'HV006' | 'HV007' | 'HV008' | 'HV009';
  title: string;
  detail: string;
  severity: 'high' | 'medium' | 'low';
  line?: number;
}

export interface ParsedValues {
  values: Record<string, string>;
  lines: Record<string, number>;
  errors: string[];
}

/** Flattens YAML maps to dotted paths. List items are joined into one comma-separated value. */
export function parseValues(text: string): ParsedValues {
  const values: Record<string, string> = {};
  const lines: Record<string, number> = {};
  const errors: string[] = [];
  const stack: { indent: number; key: string }[] = [];
  text.split('\n').forEach((raw, i) => {
    const line = raw.replace(/\s+#.*$/, '');
    if (!line.trim() || line.trim().startsWith('#')) return;
    const indent = line.length - line.trimStart().length;
    if (indent % 2 !== 0) {
      errors.push(`Line ${i + 1}: use two spaces per indentation level.`);
      return;
    }
    while (stack.length && (stack[stack.length - 1]?.indent ?? 0) >= indent) stack.pop();
    const t = line.trim();
    if (t.startsWith('- ')) {
      const path = stack.map((s) => s.key).join('.');
      values[path] = values[path] ? `${values[path]},${t.slice(2).trim()}` : t.slice(2).trim();
      lines[path] ??= i + 1;
      return;
    }
    const m = /^([A-Za-z0-9_.-]+):\s*(.*)$/.exec(t);
    if (!m) {
      errors.push(`Line ${i + 1}: expected "key: value".`);
      return;
    }
    const key = m[1] as string;
    const value = (m[2] ?? '').replace(/^["']|["']$/g, '');
    const path = [...stack.map((s) => s.key), key].join('.');
    if (value === '') stack.push({ indent, key });
    else {
      values[path] = value;
      lines[path] = i + 1;
    }
  });
  return { values, lines, errors };
}

const SECRETISH = /(password|passwd|secret|token|apikey|api_key)$/i;

export function lintValues(text: string): { findings: ValuesFinding[]; errors: string[] } {
  const { values: v, lines, errors } = parseValues(text);
  const f: ValuesFinding[] = [];
  const at = (k: string) => lines[k];
  const sc = 'securityContext';
  if (v[`${sc}.runAsNonRoot`] !== 'true') f.push({ id: 'HV001', severity: 'high', title: 'May run as root', detail: 'Set securityContext.runAsNonRoot: true (and a runAsUser above 0).', line: at(`${sc}.runAsNonRoot`) });
  if (v[`${sc}.readOnlyRootFilesystem`] !== 'true') f.push({ id: 'HV002', severity: 'medium', title: 'Writable root filesystem', detail: 'Set readOnlyRootFilesystem: true and mount an emptyDir for /tmp if the app needs one.', line: at(`${sc}.readOnlyRootFilesystem`) });
  if (v[`${sc}.allowPrivilegeEscalation`] !== 'false') f.push({ id: 'HV003', severity: 'medium', title: 'Privilege escalation allowed', detail: 'Set allowPrivilegeEscalation: false.', line: at(`${sc}.allowPrivilegeEscalation`) });
  if (v[`${sc}.privileged`] === 'true') f.push({ id: 'HV004', severity: 'high', title: 'Privileged container', detail: 'privileged: true gives the container almost full access to the node. Remove it.', line: at(`${sc}.privileged`) });
  const tag = v['image.tag'] ?? '';
  if ((!tag || tag === 'latest') && !v['image.digest']) f.push({ id: 'HV005', severity: 'medium', title: 'Image not pinned', detail: 'Use an immutable tag or, better, image.digest: sha256:... so the image cannot change under you.', line: at('image.tag') });
  for (const [k, val] of Object.entries(v)) {
    const leaf = k.split('.').pop() ?? '';
    if (SECRETISH.test(leaf) && !/^existing/i.test(leaf) && val && !/secretKeyRef|existingSecret|\{\{/.test(val)) {
      f.push({ id: 'HV006', severity: 'high', title: `Plaintext secret in ${k}`, detail: 'Values files live in Git. Reference a Secret (existingSecret / secretKeyRef) managed by SOPS or External Secrets instead.', line: at(k) });
    }
  }
  if (!v['resources.limits.memory']) f.push({ id: 'HV007', severity: 'medium', title: 'No memory limit', detail: 'Set resources.requests and resources.limits.memory so one pod cannot starve a node.', line: at('resources.limits.memory') });
  if (v.hostNetwork === 'true') f.push({ id: 'HV008', severity: 'high', title: 'hostNetwork enabled', detail: 'The pod shares the node’s network and can reach anything the node can. Remove hostNetwork.', line: at('hostNetwork') });
  const caps = v[`${sc}.capabilities.add`] ?? '';
  if (/SYS_ADMIN|NET_ADMIN|ALL/.test(caps)) f.push({ id: 'HV009', severity: 'high', title: `Dangerous capability added (${caps})`, detail: 'Drop ALL capabilities and add back only what is proven necessary (usually nothing).', line: at(`${sc}.capabilities.add`) });
  return { findings: f, errors };
}

export const VULNERABLE_VALUES = `image:
  repository: shopstack/catalog-svc
  tag: latest
hostNetwork: true
securityContext:
  privileged: true
  allowPrivilegeEscalation: true
  capabilities:
    add:
      - NET_ADMIN
env:
  DB_USER: catalog
  dbPassword: EXAMPLE-NOT-A-SECRET-007
`;

export const HARDENED_VALUES = `image:
  repository: shopstack/catalog-svc
  tag: "1.9.2"
  digest: sha256:4f1c0de0000000000000000000000000000000000000000000000000000000000
securityContext:
  runAsNonRoot: true
  runAsUser: 10001
  readOnlyRootFilesystem: true
  allowPrivilegeEscalation: false
  capabilities:
    drop:
      - ALL
resources:
  requests:
    cpu: 250m
    memory: 384Mi
  limits:
    memory: 384Mi
env:
  DB_USER: catalog
  existingSecret: catalog-db
`;
