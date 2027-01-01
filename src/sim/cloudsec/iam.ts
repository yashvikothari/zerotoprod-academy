/**
 * IAM least-privilege trimmer. A policy is a list of grants (action pattern + resource pattern).
 * Ninety days of access logs show what the orders-svc role really uses. Patterns support a trailing "*".
 */
export interface Grant {
  id: string;
  action: string;
  resource: string;
}

export interface Usage {
  action: string;
  resource: string;
  count: number;
}

export function matches(pattern: string, value: string): boolean {
  if (pattern === '*') return true;
  if (pattern.endsWith('*')) return value.startsWith(pattern.slice(0, -1));
  return pattern === value;
}

export function allows(grants: Grant[], u: { action: string; resource: string }): boolean {
  return grants.some((g) => matches(g.action, u.action) && matches(g.resource, u.resource));
}

/** Everything an action/resource catalogue makes possible, to measure how much a grant over-allows. */
export const CATALOGUE: { action: string; resource: string }[] = [
  ...['storage:GetObject', 'storage:PutObject', 'storage:DeleteObject', 'storage:PutBucketPolicy', 'storage:ListBucket'].flatMap((a) =>
    ['storage:assets/invoices/', 'storage:assets/catalog/', 'storage:backups/orders/'].map((r) => ({ action: a, resource: r })),
  ),
  ...['queue:Send', 'queue:Receive', 'queue:Purge'].map((a) => ({ action: a, resource: 'queue:order-events' })),
  ...['kms:Decrypt', 'kms:Encrypt', 'kms:ScheduleKeyDeletion'].map((a) => ({ action: a, resource: 'kms:orders-key' })),
  ...['iam:CreateAccessKey', 'iam:AttachPolicy'].map((a) => ({ action: a, resource: 'iam:*' })),
];

export const USAGE: Usage[] = [
  { action: 'storage:PutObject', resource: 'storage:assets/invoices/', count: 41210 },
  { action: 'storage:GetObject', resource: 'storage:assets/invoices/', count: 9120 },
  { action: 'queue:Send', resource: 'queue:order-events', count: 120400 },
  { action: 'kms:Decrypt', resource: 'kms:orders-key', count: 302 },
];

export const START_POLICY: Grant[] = [
  { id: 'g1', action: 'storage:*', resource: '*' },
  { id: 'g2', action: 'queue:*', resource: 'queue:order-events' },
  { id: 'g3', action: 'kms:*', resource: 'kms:orders-key' },
  { id: 'g4', action: 'iam:*', resource: '*' },
];

/** Narrower replacements offered for each starting grant. */
export const NARROWER: Record<string, Grant[]> = {
  g1: [
    { id: 'g1a', action: 'storage:PutObject', resource: 'storage:assets/invoices/' },
    { id: 'g1b', action: 'storage:GetObject', resource: 'storage:assets/invoices/' },
    { id: 'g1c', action: 'storage:*', resource: 'storage:assets/*' },
  ],
  g2: [{ id: 'g2a', action: 'queue:Send', resource: 'queue:order-events' }],
  g3: [{ id: 'g3a', action: 'kms:Decrypt', resource: 'kms:orders-key' }],
  g4: [],
};

export interface IamResult {
  broken: Usage[];
  excess: { action: string; resource: string }[];
  dangerous: { action: string; resource: string }[];
  score: number;
}

const DANGEROUS = /PutBucketPolicy|DeleteObject|Purge|ScheduleKeyDeletion|^iam:/;

export function evaluatePolicy(grants: Grant[]): IamResult {
  const broken = USAGE.filter((u) => !allows(grants, u));
  const used = (c: { action: string; resource: string }) => USAGE.some((u) => u.action === c.action && u.resource === c.resource);
  const excess = CATALOGUE.filter((c) => allows(grants, c) && !used(c));
  const dangerous = excess.filter((c) => DANGEROUS.test(c.action));
  const score = broken.length ? 0 : Math.round(100 * (1 - excess.length / CATALOGUE.length));
  return { broken, excess, dangerous, score };
}
