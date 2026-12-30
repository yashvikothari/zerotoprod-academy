import { describe, expect, it } from 'vitest';
import { createZipfSampler, mulberry32 } from '../../src/sim/rng';

describe('mulberry32', () => {
  it('is deterministic for a seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const xs = Array.from({ length: 5 }, () => a());
    expect(Array.from({ length: 5 }, () => b())).toEqual(xs);
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
  });

  it('differs between seeds', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });
});

describe('createZipfSampler', () => {
  it('favours low keys when skewed', () => {
    const sample = createZipfSampler(100, 1.2, mulberry32(7));
    const counts = new Array(100).fill(0);
    for (let i = 0; i < 10_000; i++) counts[sample()]++;
    expect(counts[0]).toBeGreaterThan(counts[10] * 5);
  });

  it('is roughly uniform with s = 0', () => {
    const sample = createZipfSampler(10, 0, mulberry32(3));
    const counts = new Array(10).fill(0);
    for (let i = 0; i < 20_000; i++) counts[sample()]++;
    for (const c of counts) expect(c).toBeGreaterThan(1500);
  });

  it('rejects invalid sizes', () => {
    expect(() => createZipfSampler(0, 1, mulberry32(1))).toThrow();
  });
});
