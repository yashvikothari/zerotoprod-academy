/**
 * Redis cache-aside simulator for catalog-svc product lookups.
 * One tick is one second. Requests within a tick are spread evenly in time so that a miss that
 * is still loading from the database can be seen by the requests right behind it (stampede).
 */
import { createZipfSampler, mulberry32 } from '../rng';

export type EvictionPolicy = 'allkeys-lru' | 'allkeys-lfu' | 'volatile-ttl' | 'noeviction';
export type StampedeProtection = 'none' | 'lock' | 'early-refresh';

export interface CacheConfig {
  keyspace: number;
  zipfS: number;
  rps: number;
  writeRatio: number;
  /** TTL in seconds. 0 means keys never expire. */
  ttlSec: number;
  /** Random +/- spread applied to each TTL, in percent. */
  jitterPct: number;
  /** maxmemory, expressed as the number of keys that fit. */
  maxKeys: number;
  policy: EvictionPolicy;
  dbLatencyMs: number;
  /** Key 0 is the homepage "featured products" list: an expensive query. */
  hotKeyDbLatencyMs: number;
  cacheLatencyMs: number;
  /** A deploy job pre-loads the most popular keys at t = 0, all with the same TTL. */
  warmStart: boolean;
  protection: StampedeProtection;
  ticks: number;
  seed: number;
}

export const DEFAULT_CACHE_CONFIG: CacheConfig = {
  keyspace: 2_000,
  zipfS: 1.0,
  rps: 400,
  writeRatio: 0.02,
  ttlSec: 30,
  jitterPct: 0,
  maxKeys: 300,
  policy: 'allkeys-lru',
  dbLatencyMs: 40,
  hotKeyDbLatencyMs: 500,
  cacheLatencyMs: 1,
  warmStart: true,
  protection: 'none',
  ticks: 90,
  seed: 7,
};

export interface CacheTick {
  tick: number;
  reads: number;
  hits: number;
  hitRatio: number;
  dbQueries: number;
  evictions: number;
  expirations: number;
  rejectedWrites: number;
  /** DB queries for the single most popular key in this second. */
  hotKeyDbQueries: number;
  p95Ms: number;
}

export interface CacheResult {
  ticks: CacheTick[];
  overallHitRatio: number;
  totalDbQueries: number;
  peakDbQps: number;
  peakHotKeyDbQueries: number;
  totalEvictions: number;
  totalRejected: number;
}

interface Entry {
  expiresAt: number;
  lastAccess: number;
  freq: number;
}

export function simulateCache(cfg: CacheConfig): CacheResult {
  const rng = mulberry32(cfg.seed);
  const sample = createZipfSampler(
    Math.max(1, Math.round(cfg.keyspace)),
    Math.max(0, cfg.zipfS),
    rng,
  );
  const cache = new Map<number, Entry>();
  /** Key -> time (s) when an in-flight DB load will finish and fill the cache. */
  const pending = new Map<number, number>();
  const out: CacheTick[] = [];
  const dbMs = (key: number) => (key === 0 ? cfg.hotKeyDbLatencyMs : cfg.dbLatencyMs);
  const rps = Math.max(1, Math.round(cfg.rps));
  const ttlFor = () => {
    if (cfg.ttlSec <= 0) return Number.POSITIVE_INFINITY;
    const j = (cfg.jitterPct / 100) * cfg.ttlSec;
    return cfg.ttlSec + (rng() * 2 - 1) * j;
  };
  let totalReads = 0;
  let totalHits = 0;
  let totalDb = 0;
  let totalEvict = 0;
  let totalRejected = 0;
  if (cfg.warmStart) {
    for (let k = 0; k < Math.min(cfg.maxKeys, cfg.keyspace); k++)
      cache.set(k, { expiresAt: ttlFor(), lastAccess: 0, freq: 1 });
  }

  const evictOne = (): boolean => {
    if (cfg.policy === 'noeviction') return false;
    let victim: number | undefined;
    let best: Entry | undefined;
    for (const [k, e] of cache) {
      let better: boolean;
      if (cfg.policy === 'allkeys-lru') better = !best || e.lastAccess < best.lastAccess;
      else if (cfg.policy === 'allkeys-lfu')
        better =
          !best || e.freq < best.freq || (e.freq === best.freq && e.lastAccess < best.lastAccess);
      // volatile-ttl only considers keys that have a TTL, soonest expiry first.
      else better = Number.isFinite(e.expiresAt) && (!best || e.expiresAt < best.expiresAt);
      if (better) {
        best = e;
        victim = k;
      }
    }
    if (victim === undefined) return false;
    cache.delete(victim);
    return true;
  };

  for (let tick = 0; tick < cfg.ticks; tick++) {
    let reads = 0;
    let hits = 0;
    let db = 0;
    let evictions = 0;
    let expirations = 0;
    let rejected = 0;
    let hotDb = 0;
    const latencies: number[] = [];

    // LFU counters decay over time, like Redis' lfu-decay-time.
    if (cfg.policy === 'allkeys-lfu' && tick % 10 === 0)
      for (const e of cache.values()) e.freq = Math.floor(e.freq / 2);

    for (let i = 0; i < rps; i++) {
      const now = tick + i / rps;
      // Complete in-flight loads.
      for (const [k, at] of pending) {
        if (at <= now) {
          pending.delete(k);
          if (!cache.has(k) && cache.size >= cfg.maxKeys) {
            if (evictOne()) evictions++;
            else {
              rejected++;
              continue;
            }
          }
          const prev = cache.get(k);
          cache.set(k, {
            expiresAt: now + ttlFor(),
            lastAccess: prev?.lastAccess ?? now,
            freq: prev?.freq ?? 1,
          });
        }
      }
      const key = sample();
      // The homepage list (key 0) is only rebuilt on expiry; other keys see product edits.
      if (key !== 0 && rng() < cfg.writeRatio) {
        // Cache-aside write: update the database, then delete the cached copy.
        db++;
        cache.delete(key);
        latencies.push(cfg.dbLatencyMs);
        continue;
      }
      reads++;
      const e = cache.get(key);
      if (e && e.expiresAt <= now) {
        cache.delete(key);
        expirations++;
      }
      const live = cache.get(key);
      if (live) {
        hits++;
        live.lastAccess = now;
        live.freq++;
        latencies.push(cfg.cacheLatencyMs);
        if (
          cfg.protection === 'early-refresh' &&
          Number.isFinite(live.expiresAt) &&
          live.expiresAt - now < 0.1 * cfg.ttlSec &&
          !pending.has(key)
        ) {
          pending.set(key, now + dbMs(key) / 1000);
          db++;
          if (key === 0) hotDb++;
        }
        continue;
      }
      const inflight = pending.get(key);
      if (inflight !== undefined && cfg.protection !== 'none') {
        // Single-flight: wait for the request already loading this key.
        latencies.push(cfg.cacheLatencyMs + (inflight - now) * 1000);
        continue;
      }
      db++;
      if (key === 0) hotDb++;
      latencies.push(cfg.cacheLatencyMs + dbMs(key));
      if (inflight === undefined) pending.set(key, now + dbMs(key) / 1000);
    }

    latencies.sort((a, b) => a - b);
    const p95 = latencies.length
      ? (latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))] as number)
      : 0;
    totalReads += reads;
    totalHits += hits;
    totalDb += db;
    totalEvict += evictions;
    totalRejected += rejected;
    out.push({
      tick,
      reads,
      hits,
      hitRatio: reads ? hits / reads : 0,
      dbQueries: db,
      evictions,
      expirations,
      rejectedWrites: rejected,
      hotKeyDbQueries: hotDb,
      p95Ms: p95,
    });
  }

  const steady = out;
  return {
    ticks: out,
    overallHitRatio: totalReads ? totalHits / totalReads : 0,
    totalDbQueries: totalDb,
    peakDbQps: Math.max(0, ...steady.map((t) => t.dbQueries)),
    peakHotKeyDbQueries: Math.max(0, ...steady.map((t) => t.hotKeyDbQueries)),
    totalEvictions: totalEvict,
    totalRejected,
  };
}
