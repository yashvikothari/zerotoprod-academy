import { describe, expect, it } from 'vitest';
import { DRILLS, getDrill } from '../../src/content/labs';
import { LAB_SUMMARIES } from '../../src/content/labs/summaries';
import { evaluateDrill, takeAction } from '../../src/sim/drills/engine';

const SOLUTIONS: Record<string, string[]> = {
  'lab-a-lock-storm': ['show-pools', 'stat-activity', 'pg-locks', 'kill-blocker', 'transaction-pooling', 'guard-rails', 'judge-pitr'],
  'lab-b-oom-pvc': ['describe-pod', 'top-pods', 'cpu-stat', 'right-size', 'describe-node', 'events', 'confirm-node', 'remove-node', 'probes', 'fix-probes'],
  'lab-c-redis-boundary': ['auth-logs', 'info-memory', 'policy', 'queue', 'split', 'classify'],
  'lab-d-backup-secrets': ['read-script', 'sizes', 'trace', 'pipefail', 'size-guard', 'find-secret', 'rotate', 'secret-ref', 'roles'],
  'lab-e-control-plane': ['check-workloads', 'link-deploy', 'rollback-app', 'hold-db', 'dr-provision', 'dr-secrets', 'dr-bootstrap', 'dr-diff', 'dr-pitr'],
  'drill-traefik-drift': ['curl', 'routers', 'ansible-log', 'fix-template', 'check-diff', 'apply'],
};

describe('drill content', () => {
  it('has the five mini-labs plus the Stage 2 drill, with summaries in sync', () => {
    expect(DRILLS.filter((d) => d.miniLab)).toHaveLength(5);
    for (const s of LAB_SUMMARIES) {
      const d = getDrill(s.id)!;
      expect({ title: d.title, stage: d.stage, trackId: d.trackId, symptoms: d.symptoms, summary: d.summary }).toEqual({ title: s.title, stage: s.stage, trackId: s.trackId, symptoms: s.symptoms, summary: s.summary });
    }
    expect(LAB_SUMMARIES.map((s) => s.id).sort()).toEqual(DRILLS.filter((d) => d.miniLab).map((d) => d.id).sort());
  });

  it.each(DRILLS.map((d) => d.id))('%s is well formed', (id: string) => {
    const d = getDrill(id)!;
    const ids = d.actions.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(d.hints).toHaveLength(3);
    expect(d.takeaway.options.map((o) => o.id)).toContain(d.takeaway.correct);
    expect(d.actions.filter((a) => a.kind === 'trap').length).toBeGreaterThanOrEqual(2);
    for (const a of d.actions) if (a.kind === 'trap') expect(a.trap?.why.length, a.id).toBeGreaterThan(20);
    const setFlags = new Set(d.actions.flatMap((a) => a.sets ?? []));
    for (const g of d.goals) for (const f of g.flags) expect(setFlags.has(f), `${id} goal flag ${f}`).toBe(true);
    for (const a of d.actions) for (const f of a.needs ?? []) expect(setFlags.has(f), `${id} needs ${f}`).toBe(true);
  });

  it.each(Object.keys(SOLUTIONS))('%s can be solved with no traps', (id: string) => {
    const d = getDrill(id)!;
    const r = evaluateDrill(d, SOLUTIONS[id]!);
    expect(r.complete).toBe(true);
    expect(r.trapsHit).toHaveLength(0);
    expect(r.score).toBe(100);
    expect(r.log.every((e) => !e.blocked)).toBe(true);
  });

  it.each(DRILLS.map((d) => d.id))('%s penalises every trap', (id: string) => {
    const d = getDrill(id)!;
    const traps = d.actions.filter((a) => a.kind === 'trap');
    const r = evaluateDrill(d, [...SOLUTIONS[id]!, ...traps.map((t) => t.id)]);
    expect(r.trapsHit).toHaveLength(traps.length);
    expect(r.score).toBe(Math.max(0, 100 - 15 * traps.length));
  });
});

describe('drill engine', () => {
  const lab = getDrill('lab-a-lock-storm')!;

  it('blocks actions until their prerequisites are known, and allows a retry', () => {
    let taken = takeAction(lab, [], 'kill-blocker');
    let r = evaluateDrill(lab, taken);
    expect(r.log[0]?.blocked).toBe(true);
    expect(r.flags.has('blocker-killed')).toBe(false);
    taken = takeAction(lab, takeAction(lab, taken, 'pg-locks'), 'kill-blocker');
    r = evaluateDrill(lab, taken);
    expect(r.flags.has('blocker-killed')).toBe(true);
    expect(takeAction(lab, taken, 'kill-blocker')).toBe(taken);
  });

  it('enforces ordered goals', () => {
    const e = getDrill('lab-e-control-plane')!;
    const base = ['check-workloads', 'link-deploy', 'rollback-app', 'hold-db'];
    const wrong = evaluateDrill(e, [...base, 'dr-diff', 'dr-provision', 'dr-secrets', 'dr-bootstrap', 'dr-pitr']);
    expect(wrong.goalsMet).not.toContain('dr-order');
    const right = evaluateDrill(e, [...base, 'dr-provision', 'dr-secrets', 'dr-bootstrap', 'dr-diff', 'dr-pitr']);
    expect(right.goalsMet).toContain('dr-order');
  });

  it('stops DR before the live incident is mitigated', () => {
    const e = getDrill('lab-e-control-plane')!;
    expect(evaluateDrill(e, ['dr-provision']).log[0]?.blocked).toBe(true);
  });
});
