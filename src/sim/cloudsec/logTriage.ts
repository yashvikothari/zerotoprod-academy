/** Security log triage drill: classify audit events and choose the first containment step. */
export type Verdict = 'benign' | 'suspicious' | 'malicious';

export interface LogEvent {
  id: string;
  time: string;
  source: string;
  actor: string;
  ip: string;
  event: string;
  verdict: Verdict;
  why: string;
}

export const EVENTS: LogEvent[] = [
  { id: 'e1', time: '01:02:11', source: 'cloud-audit', actor: 'ci-deployer', ip: '10.60.3.15', event: 'AssumeRole deploy-shop (OIDC, 15 min)', verdict: 'benign', why: 'Normal CI deploy with a short-lived credential from the CI runner subnet.' },
  { id: 'e2', time: '02:14:40', source: 'cloud-audit', actor: 'dana.ops', ip: '198.51.100.77', event: 'ConsoleLogin success, MFA: false', verdict: 'suspicious', why: 'Admin login without MFA from an address never seen for this user.' },
  { id: 'e3', time: '02:15:03', source: 'cloud-audit', actor: 'dana.ops', ip: '198.51.100.77', event: 'CreateAccessKey for user dana.ops', verdict: 'malicious', why: 'Creating a long-lived key right after an unusual login is classic persistence.' },
  { id: 'e4', time: '02:16:20', source: 'k8s-audit', actor: 'system:serviceaccount:shop:orders', ip: '10.60.4.33', event: 'get secrets/orders-db', verdict: 'benign', why: 'The orders service reading its own Secret at startup.' },
  { id: 'e5', time: '02:17:45', source: 'cloud-audit', actor: 'dana.ops', ip: '198.51.100.77', event: 'PutBucketPolicy assets: Principal "*" GetObject', verdict: 'malicious', why: 'Making the invoices bucket public is data exfiltration.' },
  { id: 'e6', time: '02:18:02', source: 'storage-access', actor: 'anonymous', ip: '198.51.100.200', event: 'GetObject assets/invoices/2026-05/* (4,120 objects)', verdict: 'malicious', why: 'Bulk anonymous download of invoices right after the policy change.' },
  { id: 'e7', time: '02:20:10', source: 'ssh', actor: 'deploy', ip: '10.60.3.20', event: 'Accepted publickey for deploy from bastion', verdict: 'benign', why: 'Key-based login through the bastion, as designed.' },
  { id: 'e8', time: '02:21:33', source: 'ssh', actor: 'root', ip: '198.51.100.150', event: 'Failed password for root (x 240 in 60 s)', verdict: 'suspicious', why: 'Internet brute force. Noisy but failing, because password auth for root should be off; check that it is.' },
  { id: 'e9', time: '02:25:00', source: 'k8s-audit', actor: 'kube-system:hpa', ip: '10.60.4.2', event: 'scale deployment/catalog-svc 4 → 6', verdict: 'benign', why: 'The autoscaler doing its job.' },
];

export const CONTAINMENT = [
  { id: 'disable-user', text: 'Disable dana.ops, revoke the new access key and active sessions, then revert the bucket policy', correct: true },
  { id: 'delete-bucket', text: 'Delete the assets bucket so nothing more can be downloaded', correct: false },
  { id: 'block-ssh-ip', text: 'Block 198.51.100.150 in the SSH firewall', correct: false },
  { id: 'reboot-nodes', text: 'Reboot all Kubernetes nodes', correct: false },
] as const;

export interface TriageResult {
  correct: number;
  total: number;
  missedMalicious: LogEvent[];
  falseAlarms: LogEvent[];
  containmentCorrect: boolean;
  score: number;
}

export function evaluateTriage(verdicts: Record<string, Verdict | undefined>, containment: string | null): TriageResult {
  let correct = 0;
  const missedMalicious: LogEvent[] = [];
  const falseAlarms: LogEvent[] = [];
  for (const e of EVENTS) {
    const v = verdicts[e.id];
    if (v === e.verdict) correct++;
    if (e.verdict === 'malicious' && v !== 'malicious') missedMalicious.push(e);
    if (e.verdict === 'benign' && v && v !== 'benign') falseAlarms.push(e);
  }
  const containmentCorrect = CONTAINMENT.some((c) => c.id === containment && c.correct);
  const score = Math.round(((correct / EVENTS.length) * 80 + (containmentCorrect ? 20 : 0)));
  return { correct, total: EVENTS.length, missedMalicious, falseAlarms, containmentCorrect, score };
}
