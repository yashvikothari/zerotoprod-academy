import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isAllowedIp, scanText } from './scanner';

const ROOTS = ['src/content', 'src/sim', 'src/widgets'];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx|json)$/.test(p) ? [p] : [];
  });
}

describe('synthetic content compliance', () => {
  const all = ROOTS.flatMap(files);

  it('finds content files to scan', () => {
    expect(all.length).toBeGreaterThan(5);
  });

  it.each(all)('%s uses only synthetic addresses, domains and placeholder secrets', (file) => {
    expect(scanText(readFileSync(file, 'utf8'))).toEqual([]);
  });
});

describe('scanner self-test (negative fixtures)', () => {
  it('allows the ShopStack ranges', () => {
    for (const ip of [
      '10.60.0.1',
      '10.60.7.255',
      '203.0.113.20',
      '198.51.100.42',
      '127.0.0.1',
      '0.0.0.0',
    ]) {
      expect(isAllowedIp(ip)).toBe(true);
    }
  });

  it('flags private and public IPs outside the ranges', () => {
    expect(scanText('host 10.60.8.1')).toHaveLength(1);
    expect(scanText('host 192.168.1.10')).toHaveLength(1);
    expect(scanText('dns 8.8.8.8')).toHaveLength(1);
    expect(scanText('cidr 172.16.0.0/12')).toHaveLength(1);
  });

  it('ignores version-like strings in image tags', () => {
    expect(scanText('FROM node:20.11.1.4-slim')).toEqual([]);
    expect(scanText('pkg@1.2.3.4')).toEqual([]);
    expect(scanText('v1.2.3.4')).toEqual([]);
  });

  it('flags real-looking domains but allows reserved ones', () => {
    expect(scanText('see shop.realstore.com')).toHaveLength(1);
    expect(scanText('api.shopstack.example and ci.test and localhost')).toEqual([]);
    expect(scanText('shop.realstore.app')).toHaveLength(1);
    expect(scanText('spec.selector.app and pod.labels.app')).toEqual([]);
  });

  it('flags real secret formats', () => {
    const aws = 'AK' + 'IA' + 'ABCDEFGHIJKLMNOP';
    const gh = 'gh' + 'p_' + 'a'.repeat(36);
    const pem = '-----BEGIN ' + 'RSA PRIVATE KEY-----';
    const jwt = 'ey' + 'JhbGciOiJIUzI1NiJ9.ey' + 'JzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJlLXZhbHVl';
    for (const s of [aws, gh, pem, jwt]) expect(scanText(s).length).toBeGreaterThan(0);
  });

  it('requires the EXAMPLE-NOT-A-SECRET- prefix for literal secrets', () => {
    expect(scanText('password=hunter2')).toHaveLength(1);
    expect(scanText('password=EXAMPLE-NOT-A-SECRET-001')).toEqual([]);
    expect(scanText('password: ${DB_PASSWORD}')).toEqual([]);
  });
});
