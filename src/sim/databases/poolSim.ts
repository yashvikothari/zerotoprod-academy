/**
 * Connection pool simulator for orders-svc in front of orders-db, with or without PgBouncer.
 * Steady-state queueing model (M/M/c, Erlang C). Teaching model only: real traffic is burstier.
 */

export type PoolMode = 'session' | 'transaction';

export interface PoolConfig {
  appReplicas: number;
  /** Connections each app replica's pool opens (and keeps open). */
  poolPerReplica: number;
  /** Requests per second across all replicas; each request runs one transaction. */
  rps: number;
  /** Average time a transaction holds a connection, in ms. */
  queryMs: number;
  /** PostgreSQL max_connections (default 100). */
  maxConnections: number;
  /** superuser_reserved_connections (default 3). */
  reserved: number;
  pgbouncer: boolean;
  poolMode: PoolMode;
  /** PgBouncer default_pool_size: server connections per database/user pair. */
  defaultPoolSize: number;
  /** How long a request waits for a connection before failing, in ms. */
  waitTimeoutMs: number;
}

export const DEFAULT_POOL_CONFIG: PoolConfig = {
  appReplicas: 12,
  poolPerReplica: 10,
  rps: 800,
  queryMs: 15,
  maxConnections: 100,
  reserved: 3,
  pgbouncer: false,
  poolMode: 'transaction',
  defaultPoolSize: 20,
  waitTimeoutMs: 1000,
};

/** Illustrative memory per PostgreSQL backend process, in MB. Real usage depends on work_mem and the query. */
export const MB_PER_CONNECTION = 10;

export interface PoolResult {
  /** Connections the app tries to open to PostgreSQL (or to PgBouncer). */
  clientConnections: number;
  /** Connections actually open on PostgreSQL. */
  serverConnections: number;
  availableSlots: number;
  refusedConnections: number;
  /** Servers that can do work for requests. */
  workingServers: number;
  offeredLoad: number;
  utilization: number;
  stable: boolean;
  pWait: number;
  meanWaitMs: number;
  p95WaitMs: number;
  errorRate: number;
  memoryMb: number;
  errors: string[];
  notes: string[];
}

/** Erlang C probability that an arriving request has to wait, for c servers and offered load a (Erlangs). */
export function erlangC(c: number, a: number): number {
  if (c <= 0) return 1;
  if (a <= 0) return 0;
  if (a >= c) return 1;
  let b = 1;
  for (let k = 1; k <= c; k++) b = (a * b) / (k + a * b);
  const rho = a / c;
  return b / (1 - rho * (1 - b));
}

interface QueueStats {
  pWait: number;
  meanWaitMs: number;
  p95WaitMs: number;
  timeoutRate: number;
  utilization: number;
  stable: boolean;
}

function queue(c: number, lambda: number, serviceMs: number, timeoutMs: number): QueueStats {
  const s = serviceMs / 1000;
  const a = lambda * s;
  if (c <= 0)
    return {
      pWait: 1,
      meanWaitMs: Infinity,
      p95WaitMs: Infinity,
      timeoutRate: lambda > 0 ? 1 : 0,
      utilization: lambda > 0 ? Infinity : 0,
      stable: lambda === 0,
    };
  const utilization = a / c;
  if (a >= c) {
    // Overloaded: the queue grows without bound; only capacity's worth of requests is served.
    return {
      pWait: 1,
      meanWaitMs: Infinity,
      p95WaitMs: Infinity,
      timeoutRate: Math.max(0, 1 - c / a),
      utilization,
      stable: false,
    };
  }
  const pWait = erlangC(c, a);
  const rate = (c - a) / serviceMs; // per ms, for the conditional exponential wait
  const meanWaitMs = pWait / rate;
  const p95WaitMs = pWait > 0.05 ? Math.log(pWait / 0.05) / rate : 0;
  const timeoutRate = pWait * Math.exp(-rate * timeoutMs);
  return { pWait, meanWaitMs, p95WaitMs, timeoutRate, utilization, stable: true };
}

export function simulatePool(cfg: PoolConfig): PoolResult {
  const replicas = Math.max(1, Math.round(cfg.appReplicas));
  const perReplica = Math.max(1, Math.round(cfg.poolPerReplica));
  const available = Math.max(0, cfg.maxConnections - cfg.reserved);
  const clients = replicas * perReplica;
  const errors: string[] = [];
  const notes: string[] = [];

  let serverConnections: number;
  let refused = 0;
  let working: number;
  let stats: QueueStats;
  let extraErrorRate = 0;

  if (!cfg.pgbouncer) {
    serverConnections = Math.min(clients, available);
    refused = clients - serverConnections;
    // Each replica only uses its own pool, so model one queue per replica.
    const perReplicaServers = Math.floor(serverConnections / replicas);
    working = perReplicaServers * replicas;
    const q = queue(perReplicaServers, cfg.rps / replicas, cfg.queryMs, cfg.waitTimeoutMs);
    stats = q;
    if (refused > 0) {
      errors.push(
        `FATAL: sorry, too many clients already (${refused} of ${clients} pool connections refused)`,
      );
      notes.push(
        `The app asks for ${replicas} x ${perReplica} = ${clients} connections, but PostgreSQL only has ${available} slots for the app (${cfg.maxConnections} max_connections minus ${cfg.reserved} reserved).`,
      );
    }
  } else {
    const pool = Math.max(1, Math.round(cfg.defaultPoolSize));
    serverConnections = Math.min(pool, available);
    if (pool > available) {
      errors.push(
        `FATAL: sorry, too many clients already (PgBouncer pool of ${pool} is larger than the ${available} available slots)`,
      );
    }
    if (cfg.poolMode === 'transaction') {
      working = serverConnections;
      stats = queue(working, cfg.rps, cfg.queryMs, cfg.waitTimeoutMs);
      notes.push(
        `Transaction mode: ${clients} app connections share ${serverConnections} server connections. A server connection is borrowed only for the length of one transaction.`,
      );
      notes.push(
        'Transaction mode breaks session state: SET, session advisory locks, LISTEN and (on older PgBouncer versions) prepared statements do not survive between transactions.',
      );
    } else {
      // Session mode pins a server connection to a client connection for its whole life.
      // Long-lived app pools never give them back, so extra clients wait forever.
      working = Math.min(serverConnections, clients);
      const stuck = Math.max(0, clients - working);
      extraErrorRate = clients > 0 ? stuck / clients : 0;
      const q = queue(working, cfg.rps * (1 - extraErrorRate), cfg.queryMs, cfg.waitTimeoutMs);
      stats = q;
      if (stuck > 0) {
        errors.push(
          `${stuck} app connections are stuck waiting for a server connection that never frees up (session mode holds it for the whole client session).`,
        );
      }
      notes.push('Session mode behaves like no pooler when the app keeps its own long-lived pool.');
    }
  }

  const errorRate = Math.min(1, extraErrorRate + (1 - extraErrorRate) * stats.timeoutRate);
  if (!stats.stable) {
    errors.push(
      `Overloaded: requests need ${((cfg.rps * cfg.queryMs) / 1000).toFixed(1)} connections busy on average, but only ${working} can work. The wait queue grows until requests time out.`,
    );
  } else if (stats.timeoutRate > 0.001) {
    errors.push(
      `Timeouts: ${(stats.timeoutRate * 100).toFixed(1)}% of requests wait longer than ${cfg.waitTimeoutMs} ms for a connection.`,
    );
  }

  return {
    clientConnections: clients,
    serverConnections,
    availableSlots: available,
    refusedConnections: refused,
    workingServers: working,
    offeredLoad: (cfg.rps * cfg.queryMs) / 1000,
    utilization: stats.utilization,
    stable: stats.stable,
    pWait: stats.pWait,
    meanWaitMs: stats.meanWaitMs,
    p95WaitMs: stats.p95WaitMs,
    errorRate,
    memoryMb: serverConnections * MB_PER_CONNECTION,
    errors,
    notes,
  };
}
