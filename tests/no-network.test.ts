import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(p) ? [p] : [];
  });
}

describe('no runtime network access (R1.2)', () => {
  it.each(files('src'))('%s makes no network calls', (file) => {
    const src = readFileSync(file, 'utf8');
    expect(src).not.toMatch(/\bfetch\s*\(/);
    expect(src).not.toMatch(/\bXMLHttpRequest\b/);
    expect(src).not.toMatch(/\bnew\s+WebSocket\b/);
    expect(src).not.toMatch(/\bEventSource\b/);
    expect(src).not.toMatch(/navigator\.sendBeacon/);
    expect(src).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);
  });
});

describe('deployment files', () => {
  it('vercel.json rewrites to index.html and sets a strict CSP', () => {
    const v = JSON.parse(readFileSync('vercel.json', 'utf8'));
    expect(v.rewrites[0].destination).toBe('/index.html');
    const headers = v.headers[0].headers as { key: string; value: string }[];
    const csp = headers.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
    expect(csp).toMatch(/default-src 'self'/);
    expect(csp).not.toMatch(/unsafe-inline|unsafe-eval/);
    for (const key of [
      'X-Content-Type-Options',
      'Referrer-Policy',
      'Permissions-Policy',
      'X-Frame-Options',
    ]) {
      expect(headers.some((h) => h.key === key)).toBe(true);
    }
  });

  it('public/_redirects has the Netlify SPA rule', () => {
    expect(readFileSync('public/_redirects', 'utf8').trim()).toBe('/*  /index.html  200');
  });

  it('index.html has no inline scripts', () => {
    const html = readFileSync('index.html', 'utf8');
    for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
      expect(m[1]).toMatch(/src=/);
      expect(m[2]?.trim()).toBe('');
    }
  });
});
