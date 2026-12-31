import { describe, expect, it } from 'vitest';
import { DEFAULT_CACHE_CONFIG as D, simulateCache } from '../../src/sim/databases/cacheSim';

describe('cache simulator', () => {
  it('is deterministic for a seed', () => {
    expect(simulateCache(D)).toEqual(simulateCache(D));
    expect(simulateCache({ ...D, seed: 8 }).totalDbQueries).not.toBe(
      simulateCache(D).totalDbQueries,
    );
  });

  it('gets more hits with more memory and with skewed popularity', () => {
    const base = simulateCache(D).overallHitRatio;
    expect(simulateCache({ ...D, maxKeys: 2000 }).overallHitRatio).toBeGreaterThan(base);
    expect(simulateCache({ ...D, zipfS: 0 }).overallHitRatio).toBeLessThan(base);
  });

  it('stampedes the hot key without protection and not with a lock or early refresh', () => {
    const none = simulateCache(D).peakHotKeyDbQueries;
    expect(none).toBeGreaterThan(10);
    expect(simulateCache({ ...D, protection: 'lock' }).peakHotKeyDbQueries).toBeLessThanOrEqual(2);
    expect(
      simulateCache({ ...D, protection: 'early-refresh' }).peakHotKeyDbQueries,
    ).toBeLessThanOrEqual(2);
  });

  it('rejects writes with noeviction when full, and evicts with LRU', () => {
    const noevict = simulateCache({ ...D, policy: 'noeviction' });
    expect(noevict.totalRejected).toBeGreaterThan(0);
    expect(noevict.totalEvictions).toBe(0);
    const lru = simulateCache(D);
    expect(lru.totalRejected).toBe(0);
    expect(lru.totalEvictions).toBeGreaterThan(0);
  });

  it('cannot evict anything with volatile-ttl when keys have no TTL', () => {
    const r = simulateCache({ ...D, ttlSec: 0, policy: 'volatile-ttl' });
    expect(r.totalEvictions).toBe(0);
    expect(r.totalRejected).toBeGreaterThan(0);
  });

  it('LFU keeps hot keys at least as well as LRU on skewed traffic', () => {
    expect(simulateCache({ ...D, policy: 'allkeys-lfu' }).overallHitRatio).toBeGreaterThanOrEqual(
      simulateCache(D).overallHitRatio - 0.01,
    );
  });
});
