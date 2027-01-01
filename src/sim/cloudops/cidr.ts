/**
 * CIDR calculator and subnet planner. Pure IPv4 math.
 * Cloud networks usually reserve 5 addresses per subnet (network, router, DNS, one spare, broadcast).
 */
export const CLOUD_RESERVED = 5;

export interface Cidr {
  base: number;
  prefix: number;
}

export function ipToInt(ip: string): number | null {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const v = Number(p);
    if (v > 255) return null;
    n = n * 256 + v;
  }
  return n >>> 0;
}

export function intToIp(n: number): string {
  return [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
}

export function parseCidr(text: string): Cidr | { error: string } {
  const m = /^\s*([\d.]+)\/(\d{1,2})\s*$/.exec(text);
  if (!m) return { error: 'Write it as address/prefix, for example 10.60.0.0/21.' };
  const ip = ipToInt(m[1] ?? '');
  const prefix = Number(m[2]);
  if (ip === null) return { error: 'The address part is not a valid IPv4 address.' };
  if (prefix < 8 || prefix > 30) return { error: 'Use a prefix between /8 and /30.' };
  const size = 2 ** (32 - prefix);
  const base = Math.floor(ip / size) * size;
  return { base: base >>> 0, prefix };
}

export function format(c: Cidr): string {
  return `${intToIp(c.base)}/${c.prefix}`;
}

export interface CidrInfo {
  cidr: string;
  network: string;
  broadcast: string;
  firstHost: string;
  lastHost: string;
  size: number;
  usableClassic: number;
  usableCloud: number;
  netmask: string;
  /** True when the input had host bits set (for example 10.60.1.7/24). */
  normalized: boolean;
}

export function cidrInfo(c: Cidr, original?: string): CidrInfo {
  const size = 2 ** (32 - c.prefix);
  const mask = (0xffffffff << (32 - c.prefix)) >>> 0;
  return {
    cidr: format(c),
    network: intToIp(c.base),
    broadcast: intToIp(c.base + size - 1),
    firstHost: intToIp(c.base + 1),
    lastHost: intToIp(c.base + size - 2),
    size,
    usableClassic: Math.max(0, size - 2),
    usableCloud: Math.max(0, size - CLOUD_RESERVED),
    netmask: intToIp(mask),
    normalized: !!original && original.split('/')[0]?.trim() !== intToIp(c.base),
  };
}

export function split(c: Cidr, newPrefix: number): Cidr[] {
  if (newPrefix < c.prefix || newPrefix > 30) return [];
  const count = 2 ** (newPrefix - c.prefix);
  const step = 2 ** (32 - newPrefix);
  return Array.from({ length: Math.min(count, 256) }, (_, i) => ({ base: (c.base + i * step) >>> 0, prefix: newPrefix }));
}

export function overlaps(a: Cidr, b: Cidr): boolean {
  const aEnd = a.base + 2 ** (32 - a.prefix) - 1;
  const bEnd = b.base + 2 ** (32 - b.prefix) - 1;
  return a.base <= bEnd && b.base <= aEnd;
}

/** Smallest prefix whose cloud-usable host count fits `hosts`. */
export function prefixFor(hosts: number): number {
  for (let p = 30; p >= 8; p--) if (2 ** (32 - p) - CLOUD_RESERVED >= hosts) return p;
  return 8;
}

export type SubnetTier = 'public' | 'private' | 'data';

export interface SubnetRequest {
  name: string;
  hosts: number;
  tier: SubnetTier;
}

export interface Allocation extends SubnetRequest {
  cidr: string;
  prefix: number;
  usable: number;
  route: string;
}

export const ROUTE_FOR: Record<SubnetTier, string> = {
  public: '0.0.0.0/0 → internet gateway',
  private: '0.0.0.0/0 → NAT gateway (outbound only)',
  data: 'no internet route (local only)',
};

/** Allocates the largest requests first (VLSM) so blocks stay aligned. */
export function planSubnets(parent: Cidr, requests: SubnetRequest[]): { allocations: Allocation[]; error?: string; freeAddresses: number } {
  const sorted = requests.map((r, i) => ({ r, i, p: prefixFor(r.hosts) })).sort((a, b) => a.p - b.p || a.i - b.i);
  const parentEnd = parent.base + 2 ** (32 - parent.prefix);
  let cursor = parent.base;
  const out: (Allocation & { i: number })[] = [];
  for (const { r, i, p } of sorted) {
    if (p < parent.prefix) return { allocations: [], error: `${r.name} needs a /${p}, which is bigger than the whole ${format(parent)}.`, freeAddresses: 0 };
    const size = 2 ** (32 - p);
    const start = Math.ceil((cursor - 0) / size) * size;
    if (start + size > parentEnd) return { allocations: [], error: `Not enough room: ${r.name} (/${p}) does not fit in what is left of ${format(parent)}.`, freeAddresses: 0 };
    out.push({ ...r, cidr: format({ base: start >>> 0, prefix: p }), prefix: p, usable: size - CLOUD_RESERVED, route: ROUTE_FOR[r.tier], i });
    cursor = start + size;
  }
  return { allocations: out.sort((a, b) => a.i - b.i).map(({ i: _i, ...a }) => a), freeAddresses: parentEnd - cursor };
}
