/**
 * Synthetic-data scanner (R18). Flags real-looking IPs, domains and secrets in content.
 * Kept in tests/ so it is never shipped; fixtures that must look like secrets are built at runtime.
 */

const ALLOWED_V4: [number, number][] = [
  cidr('10.60.0.0/21'),
  cidr('203.0.113.0/24'),
  cidr('198.51.100.0/24'),
  cidr('127.0.0.0/8'),
];

function ipToInt(ip: string): number | null {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255))
    return null;
  return (((parts[0]! << 24) >>> 0) + (parts[1]! << 16) + (parts[2]! << 8) + parts[3]!) >>> 0;
}

function cidr(block: string): [number, number] {
  const [ip, bits] = block.split('/') as [string, string];
  const base = ipToInt(ip)!;
  const size = 2 ** (32 - Number(bits));
  return [base, base + size - 1];
}

export function isAllowedIp(ip: string): boolean {
  if (ip === '0.0.0.0') return true;
  const n = ipToInt(ip);
  if (n === null) return true; // not an IP (for example 999.1.1.1 is a version-like string)
  return ALLOWED_V4.some(([lo, hi]) => n >= lo && n <= hi);
}

const IP_RE = /(?<![\w.:@-])(\d{1,3}(?:\.\d{1,3}){3})(?![\w.]*\d)(?:\/\d{1,2})?/g;
const DOMAIN_RE = /\b(?:[a-z0-9-]+\.)+(?:com|net|org|io|dev|co|ai|app|cloud|info|biz|us|uk|de)\b/gi;
const ALLOWED_DOMAINS = new Set<string>([]);

/**
 * Context rule: Kubernetes field paths such as spec.selector.app or pod.labels.app end in the
 * label key "app", which looks like the .app TLD. They are field names, not hostnames.
 */
function isKubernetesFieldPath(match: string): boolean {
  return /^(spec|metadata)\./.test(match) || /\.(labels|selector|matchLabels)\.[a-z]+$/.test(match);
}

const SECRET_PATTERNS: [string, RegExp][] = [
  ['AWS access key id', /\bAKIA[0-9A-Z]{16}\b/],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{30,}\b/],
  ['Stripe live key', /\bsk_live_[A-Za-z0-9]{10,}\b/],
  ['Private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['JWT', /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/],
  ['Slack token', /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/],
];

const ASSIGNMENT_RE = /\b(password|passwd|secret|api[_-]?key|token)\s*[:=]\s*["']?([^\s"',;)]+)/gi;
const PLACEHOLDER_OK = /^(EXAMPLE-NOT-A-SECRET-|\$|\{\{|<|\*\*\*|process\.env|env\.|\[)/;

export interface Finding {
  rule: string;
  match: string;
}

export function scanText(text: string): Finding[] {
  const findings: Finding[] = [];
  for (const m of text.matchAll(IP_RE)) {
    const ip = m[1]!;
    if (!isAllowedIp(ip)) findings.push({ rule: 'ip-outside-allowed-ranges', match: m[0] });
  }
  for (const m of text.matchAll(DOMAIN_RE)) {
    if (isKubernetesFieldPath(m[0])) continue;
    if (!ALLOWED_DOMAINS.has(m[0].toLowerCase()))
      findings.push({ rule: 'real-looking-domain', match: m[0] });
  }
  for (const [name, re] of SECRET_PATTERNS) {
    const m = re.exec(text);
    if (m) findings.push({ rule: `secret:${name}`, match: m[0].slice(0, 12) + '…' });
  }
  for (const m of text.matchAll(ASSIGNMENT_RE)) {
    const value = m[2]!;
    if (!PLACEHOLDER_OK.test(value))
      findings.push({ rule: 'placeholder-secret-format', match: m[0] });
  }
  return findings;
}
