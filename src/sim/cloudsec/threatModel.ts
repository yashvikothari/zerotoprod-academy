/** Threat-model flow mapper: mark which data flows cross a trust boundary and pick the control that fits each. */
export type Zone = 'internet' | 'edge' | 'app' | 'data' | 'third-party' | 'ops';

export const ZONE_LABEL: Record<Zone, string> = {
  internet: 'Internet',
  edge: 'Edge (CDN, Traefik)',
  app: 'App cluster',
  data: 'Data stores',
  'third-party': 'Third parties',
  ops: 'Ops and CI',
};

export const CONTROLS = ['waf-rate-limit', 'tls-auth', 'mtls', 'db-least-privilege', 'egress-allowlist', 'mfa-short-lived', 'oidc-deploy', 'none'] as const;
export type Control = (typeof CONTROLS)[number];

export const CONTROL_LABEL: Record<Control, string> = {
  'waf-rate-limit': 'WAF rules and rate limiting',
  'tls-auth': 'TLS plus user authentication',
  mtls: 'mTLS between services',
  'db-least-privilege': 'Per-service DB role, private subnet only',
  'egress-allowlist': 'Egress allow-list via fixed NAT IP',
  'mfa-short-lived': 'SSO with MFA and short-lived certificates via bastion',
  'oidc-deploy': 'OIDC deploy identity scoped to one namespace',
  none: 'No extra control needed',
};

export interface Flow {
  id: string;
  from: string;
  to: string;
  fromZone: Zone;
  toZone: Zone;
  data: string;
  /** Controls accepted as correct for this flow. */
  good: Control[];
}

export const FLOWS: Flow[] = [
  { id: 'f1', from: 'Customer browser', to: 'CDN edge', fromZone: 'internet', toZone: 'edge', data: 'Page and API requests', good: ['waf-rate-limit'] },
  { id: 'f2', from: 'Traefik', to: 'storefront', fromZone: 'edge', toZone: 'app', data: 'HTTP with session cookie', good: ['tls-auth'] },
  { id: 'f3', from: 'storefront', to: 'cart-svc', fromZone: 'app', toZone: 'app', data: 'Cart updates', good: ['none', 'mtls'] },
  { id: 'f4', from: 'orders-svc', to: 'orders-db', fromZone: 'app', toZone: 'data', data: 'Orders and customer PII', good: ['db-least-privilege'] },
  { id: 'f5', from: 'payments-svc', to: 'Card processor', fromZone: 'app', toZone: 'third-party', data: 'Card tokens', good: ['egress-allowlist', 'mtls'] },
  { id: 'f6', from: 'Engineer laptop', to: 'Admin SSH on app hosts', fromZone: 'internet', toZone: 'ops', data: 'Shell access', good: ['mfa-short-lived'] },
  { id: 'f7', from: 'CI pipeline', to: 'Kubernetes API', fromZone: 'ops', toZone: 'app', data: 'Deployments', good: ['oidc-deploy'] },
  { id: 'f8', from: 'cart-svc', to: 'session-cache', fromZone: 'app', toZone: 'data', data: 'Sessions', good: ['db-least-privilege', 'mtls'] },
];

export function crossesBoundary(f: Flow): boolean {
  return f.fromZone !== f.toZone;
}

export interface FlowAnswer {
  crosses: boolean | null;
  control: Control | null;
}

export interface ThreatResult {
  boundaryCorrect: number;
  controlCorrect: number;
  total: number;
  missedBoundaries: Flow[];
  wrongControls: Flow[];
  score: number;
}

export function evaluateThreatModel(answers: Record<string, FlowAnswer | undefined>): ThreatResult {
  let boundaryCorrect = 0;
  let controlCorrect = 0;
  const missedBoundaries: Flow[] = [];
  const wrongControls: Flow[] = [];
  for (const f of FLOWS) {
    const a = answers[f.id];
    if (a?.crosses === crossesBoundary(f)) boundaryCorrect++;
    else if (crossesBoundary(f)) missedBoundaries.push(f);
    if (a?.control && f.good.includes(a.control)) controlCorrect++;
    else wrongControls.push(f);
  }
  const total = FLOWS.length;
  return { boundaryCorrect, controlCorrect, total, missedBoundaries, wrongControls, score: Math.round((100 * (boundaryCorrect + controlCorrect)) / (2 * total)) };
}
