import { describe, expect, it } from 'vitest';
import {
  clusterSummary,
  deletePod,
  endpoints,
  initCluster,
  setSpec,
  tickCluster,
  traceRequest,
  type ClusterState,
} from '../../src/sim/devops/cluster';

const ticks = (s: ClusterState, n: number) =>
  Array.from({ length: n }).reduce<ClusterState>((acc) => tickCluster(acc), s);

describe('cluster visualizer', () => {
  it('settles to the desired replicas with pod IPs in 10.60.4.0/22', () => {
    const s = initCluster();
    expect(clusterSummary(s)).toMatchObject({ desired: 3, ready: 3, endpoints: 3, pending: 0 });
    for (const p of s.pods) expect(p.ip).toMatch(/^10\.60\.[4-7]\.\d+$/);
    expect(new Set(s.pods.map((p) => p.node)).size).toBe(3);
  });

  it('routes a request to a ready pod', () => {
    const { trace } = traceRequest(initCluster());
    expect(trace.status).toBe(200);
    expect(trace.hops[0]?.from).toBe('client 198.51.100.42');
  });

  it('replaces a deleted pod', () => {
    const s = initCluster();
    const victim = s.pods[0]!.name;
    const after = ticks(deletePod(s, victim), 5);
    expect(after.pods.some((p) => p.name === victim)).toBe(false);
    expect(clusterSummary(after).ready).toBe(3);
  });

  it('returns 503 when the selector matches no pods', () => {
    const s = setSpec(initCluster(), { ...initCluster().spec, serviceSelectorApp: 'catalogue' });
    expect(endpoints(s)).toHaveLength(0);
    expect(traceRequest(s).trace.status).toBe(503);
  });

  it('keeps old pods serving when the new image cannot be pulled', () => {
    const s = ticks(setSpec(initCluster(), { ...initCluster().spec, imageTag: 'v9-typo' }), 8);
    expect(clusterSummary(s).failing).toBeGreaterThan(0);
    expect(clusterSummary(s).ready).toBe(3);
    expect(traceRequest(s).trace.status).toBe(200);
  });

  it('rolls out a new tag without dropping below the desired ready count', () => {
    let s = setSpec(initCluster(), { ...initCluster().spec, imageTag: 'v2' });
    let minReady = 3;
    for (let i = 0; i < 15; i++) {
      s = tickCluster(s);
      minReady = Math.min(minReady, clusterSummary(s).ready);
    }
    expect(s.pods.every((p) => p.imageTag === 'v2')).toBe(true);
    expect(minReady).toBeGreaterThanOrEqual(3);
  });

  it('leaves pods Pending when CPU requests do not fit', () => {
    const s = ticks(initCluster({ ...initCluster().spec, replicas: 5, cpuRequestM: 1000 }), 5);
    expect(clusterSummary(s)).toMatchObject({ ready: 3, pending: 2 });
    expect(s.events.some((e) => e.includes('Insufficient cpu'))).toBe(true);
  });

  it('returns 404 for an unmatched path and 502 for a wrong targetPort', () => {
    expect(
      traceRequest(setSpec(initCluster(), { ...initCluster().spec, ingressPath: '/products' }))
        .trace.status,
    ).toBe(404);
    expect(
      traceRequest(setSpec(initCluster(), { ...initCluster().spec, serviceTargetPort: 80 })).trace
        .status,
    ).toBe(502);
  });
});
