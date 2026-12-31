/**
 * Pipeline security gatekeeper: which CI/CD controls stop which simulated attacks.
 * Each attack is blocked if at least one of its blocking gates is on.
 */
export const GATES = [
  'secret-scan',
  'sast',
  'sca',
  'image-scan',
  'sign-verify',
  'branch-protection',
  'oidc-short-lived',
  'least-privilege-token',
  'pin-actions',
  'dast',
] as const;
export type Gate = (typeof GATES)[number];

export const GATE_INFO: Record<Gate, { label: string; tool: string; minutes: number }> = {
  'secret-scan': { label: 'Secret scanning on every push', tool: 'gitleaks / trufflehog style scanner', minutes: 0.5 },
  sast: { label: 'Static analysis (SAST)', tool: 'Semgrep rules', minutes: 2 },
  sca: { label: 'Dependency scan (SCA)', tool: 'Trivy fs / lockfile audit', minutes: 1 },
  'image-scan': { label: 'Container image scan', tool: 'Trivy image', minutes: 1.5 },
  'sign-verify': { label: 'Sign images, verify at deploy', tool: 'cosign sign + admission policy', minutes: 0.5 },
  'branch-protection': { label: 'Branch protection: review + required checks', tool: 'Git server settings', minutes: 0 },
  'oidc-short-lived': { label: 'OIDC short-lived deploy credentials', tool: 'CI OIDC token → 15-minute role', minutes: 0 },
  'least-privilege-token': { label: 'Least-privilege CI token scopes', tool: 'Read-only repo token, deploy only to its namespace', minutes: 0 },
  'pin-actions': { label: 'Pin third-party CI actions by commit SHA', tool: 'uses: org/action@<40-char sha>', minutes: 0 },
  dast: { label: 'Dynamic scan (DAST) on staging', tool: 'OWASP ZAP baseline', minutes: 6 },
};

export interface Attack {
  id: string;
  title: string;
  story: string;
  blockedBy: Gate[];
  impact: string;
}

export const ATTACKS: Attack[] = [
  { id: 'leaked-key', title: 'API key committed in a config file', story: 'A developer commits payments.env with a processor key.', blockedBy: ['secret-scan'], impact: 'Key usable by anyone who can read the repo or its forks.' },
  { id: 'sqli', title: 'SQL injection in a new search endpoint', story: 'String concatenation builds a WHERE clause from the query string.', blockedBy: ['sast', 'dast'], impact: 'Attackers read the orders table.' },
  { id: 'vuln-lib', title: 'Dependency with a known critical CVE', story: 'A minor version bump pulls a library with a remote-code-execution CVE.', blockedBy: ['sca', 'image-scan'], impact: 'Remote code execution in catalog-svc.' },
  { id: 'bad-base', title: 'Base image with vulnerable OpenSSL', story: 'FROM node:latest silently moved to an image with a critical CVE.', blockedBy: ['image-scan'], impact: 'Exploitable TLS library in every container.' },
  { id: 'unsigned-push', title: 'Image pushed straight to the registry by hand', story: 'Someone builds on a laptop and pushes over the release tag.', blockedBy: ['sign-verify'], impact: 'Untested, unreviewed code runs in production.' },
  { id: 'direct-main', title: 'Direct push to main without review', story: 'A rushed fix goes to main, skipping review and checks.', blockedBy: ['branch-protection'], impact: 'Every other gate is bypassed by skipping the pipeline path.' },
  { id: 'stolen-token', title: 'Long-lived CI deploy token stolen from logs', story: 'A debug step prints the environment; the cluster-admin token is in the log.', blockedBy: ['oidc-short-lived', 'least-privilege-token'], impact: 'Full cluster control for anyone with the log, until someone notices.' },
  { id: 'action-hijack', title: 'Compromised third-party CI action', story: 'A popular action’s v2 tag is moved to a malicious commit that exfiltrates secrets.', blockedBy: ['pin-actions'], impact: 'Secrets from every pipeline that uses the action.' },
  { id: 'xss', title: 'Reflected XSS on the order confirmation page', story: 'The order note is echoed into HTML without encoding.', blockedBy: ['dast', 'sast'], impact: 'Session theft for customers who open a crafted link.' },
];

export interface GateResult {
  blocked: Attack[];
  slipped: Attack[];
  minutesAdded: number;
  /** Gates that are on but block nothing extra (all their attacks are also blocked by other gates). */
  redundant: Gate[];
}

export function evaluateGates(on: Gate[]): GateResult {
  const set = new Set(on);
  const blocked = ATTACKS.filter((a) => a.blockedBy.some((g) => set.has(g)));
  const slipped = ATTACKS.filter((a) => !blocked.includes(a));
  const redundant = on.filter((g) => {
    const mine = ATTACKS.filter((a) => a.blockedBy.includes(g));
    return mine.length > 0 && mine.every((a) => a.blockedBy.some((x) => x !== g && set.has(x)));
  });
  return { blocked, slipped, minutesAdded: on.reduce((s, g) => s + GATE_INFO[g].minutes, 0), redundant };
}

/** The smallest set of gates that blocks everything (brute force over 2^10). */
export function minimalGateSet(): Gate[] {
  let best: Gate[] = [...GATES];
  for (let mask = 0; mask < 1 << GATES.length; mask++) {
    const pick = GATES.filter((_, i) => mask & (1 << i));
    if (pick.length >= best.length) continue;
    if (evaluateGates(pick).slipped.length === 0) best = pick;
  }
  return best;
}
