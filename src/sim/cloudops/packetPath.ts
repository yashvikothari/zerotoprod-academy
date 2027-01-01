/**
 * Packet-path builder: the hops a checkout request takes, and where it breaks under injected faults.
 * DNS → CDN → load balancer → Traefik → pod, then outbound through NAT to the card processor.
 */
export const HOPS = ['client', 'dns', 'cdn', 'lb', 'traefik', 'pod', 'nat', 'processor'] as const;
export type Hop = (typeof HOPS)[number];

export const HOP_INFO: Record<Hop, { label: string; detail: string }> = {
  client: { label: 'Browser', detail: '198.51.100.42 opens shop.shopstack.example' },
  dns: { label: 'DNS resolver', detail: 'shop.shopstack.example CNAME → edge.cdn.example → 203.0.113.30' },
  cdn: { label: 'CDN edge', detail: 'Terminates TLS, serves cached assets, forwards /api to the origin' },
  lb: { label: 'Load balancer (L4)', detail: '203.0.113.20:443 → healthy edge nodes in 10.60.0.0/24' },
  traefik: { label: 'Traefik (L7)', detail: 'Routes Host + PathPrefix to a Kubernetes Service' },
  pod: { label: 'checkout pod', detail: 'payments-svc on 10.60.4.0/22, must be Ready' },
  nat: { label: 'NAT gateway', detail: 'Lets private subnets call out; source IP 203.0.113.50' },
  processor: { label: 'Card processor', detail: 'External API, allow-lists 203.0.113.50 only' },
};

export const FAULTS = ['stale-dns', 'cdn-cert-expired', 'lb-no-healthy-targets', 'traefik-rule', 'pod-not-ready', 'nat-missing'] as const;
export type Fault = (typeof FAULTS)[number];

export const FAULT_INFO: Record<Fault, { label: string; hop: Hop; symptom: string; check: string }> = {
  'stale-dns': { label: 'DNS still points at the old origin', hop: 'dns', symptom: 'Connection timeout for some users (cached old record 198.51.100.9, TTL 86400)', check: 'dig +short shop.shopstack.example @resolver; compare with the expected CNAME' },
  'cdn-cert-expired': { label: 'CDN certificate expired', hop: 'cdn', symptom: 'Browser: NET::ERR_CERT_DATE_INVALID before any request is sent', check: 'openssl s_client -connect shop.shopstack.example:443 -servername shop.shopstack.example | openssl x509 -noout -dates' },
  'lb-no-healthy-targets': { label: 'All load balancer targets fail health checks', hop: 'lb', symptom: '502 Bad Gateway from the load balancer', check: 'Check target health: the health check path returns 404 since the last Traefik change' },
  'traefik-rule': { label: 'Traefik router rule does not match /api/checkout', hop: 'traefik', symptom: '404 page not found (plain text, from Traefik)', check: 'curl localhost:8080/api/http/routers on the edge node and read the rule' },
  'pod-not-ready': { label: 'No Ready checkout pods', hop: 'pod', symptom: '503 Service Unavailable: no endpoints', check: 'kubectl -n shop get endpoints payments-svc; kubectl describe pod' },
  'nat-missing': { label: 'Private subnet route to the NAT gateway removed', hop: 'nat', symptom: 'Checkout hangs 30 s then 504: the call to the card processor times out', check: 'Check the private subnet route table for 0.0.0.0/0 → NAT' },
};

export interface HopResult {
  hop: Hop;
  status: 'ok' | 'fail' | 'not-reached';
  note: string;
}

export interface PathResult {
  orderCorrect: boolean;
  orderError?: string;
  hops: HopResult[];
  outcome: string;
  firstFailure?: Fault;
}

export function checkOrder(order: Hop[]): { ok: boolean; error?: string } {
  for (let i = 0; i < HOPS.length; i++) {
    if (order[i] !== HOPS[i]) {
      const expected = HOPS[i] as Hop;
      const prev = i > 0 ? HOP_INFO[HOPS[i - 1] as Hop].label : 'the start';
      return { ok: false, error: `Step ${i + 1}: after ${prev} comes ${HOP_INFO[expected].label}, not ${HOP_INFO[order[i] as Hop]?.label ?? 'nothing'}.` };
    }
  }
  return { ok: true };
}

export function tracePath(order: Hop[], faults: Fault[]): PathResult {
  const o = checkOrder(order);
  if (!o.ok) return { orderCorrect: false, orderError: o.error, hops: [], outcome: 'Fix the order of the hops first.' };
  const hops: HopResult[] = [];
  let failed: Fault | undefined;
  for (const hop of HOPS) {
    if (failed) {
      hops.push({ hop, status: 'not-reached', note: 'Not reached' });
      continue;
    }
    const f = FAULTS.find((x) => faults.includes(x) && FAULT_INFO[x].hop === hop);
    if (f) {
      failed = f;
      hops.push({ hop, status: 'fail', note: FAULT_INFO[f].symptom });
    } else hops.push({ hop, status: 'ok', note: HOP_INFO[hop].detail });
  }
  return {
    orderCorrect: true,
    hops,
    firstFailure: failed,
    outcome: failed ? `Fails at ${HOP_INFO[FAULT_INFO[failed].hop].label}: ${FAULT_INFO[failed].symptom}. Check: ${FAULT_INFO[failed].check}` : 'Checkout succeeds end to end (200 OK).',
  };
}
