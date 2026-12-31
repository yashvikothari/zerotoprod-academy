/**
 * CI/CD pipeline builder: stages with dependencies form a DAG. This module validates the graph,
 * computes the critical path, and simulates a run with optional injected failures.
 */

export const STAGE_IDS = [
  'lint',
  'unit-test',
  'integration-test',
  'build-image',
  'image-scan',
  'push-image',
  'deploy-staging',
  'smoke-test',
  'manual-approval',
  'deploy-prod',
] as const;
export type StageId = (typeof STAGE_IDS)[number];

export const STAGE_INFO: Record<StageId, { label: string; seconds: number; description: string }> =
  {
    lint: { label: 'Lint', seconds: 60, description: 'Style and static checks.' },
    'unit-test': {
      label: 'Unit tests',
      seconds: 180,
      description: 'Fast tests of single functions and modules.',
    },
    'integration-test': {
      label: 'Integration tests',
      seconds: 300,
      description: 'Tests against a real database in a throwaway container.',
    },
    'build-image': {
      label: 'Build image',
      seconds: 240,
      description: 'docker build, tagged with the commit SHA.',
    },
    'image-scan': {
      label: 'Image scan',
      seconds: 90,
      description: 'Scan the image for known vulnerable packages.',
    },
    'push-image': {
      label: 'Push image',
      seconds: 45,
      description: 'Push to the registry so clusters can pull it.',
    },
    'deploy-staging': {
      label: 'Deploy staging',
      seconds: 120,
      description: 'Roll out to staging.shopstack.example.',
    },
    'smoke-test': {
      label: 'Smoke test',
      seconds: 90,
      description: 'A few end-to-end checks against staging.',
    },
    'manual-approval': {
      label: 'Manual approval',
      seconds: 0,
      description: 'A person approves the production release (wait time not counted).',
    },
    'deploy-prod': {
      label: 'Deploy prod',
      seconds: 150,
      description: 'Roll out to shopstack.example.',
    },
  };

export interface PipelineStage {
  id: StageId;
  needs: StageId[];
}

export type Pipeline = PipelineStage[];

export interface ValidationIssue {
  stage?: StageId;
  severity: 'error' | 'warning';
  message: string;
}

export interface PipelineAnalysis {
  valid: boolean;
  issues: ValidationIssue[];
  order: StageId[];
  criticalPath: StageId[];
  wallSeconds: number;
  sequentialSeconds: number;
}

/** Kahn's algorithm. Returns stages in a valid order and any stages stuck in a cycle. */
export function topoSort(p: Pipeline): { order: StageId[]; cyclic: StageId[] } {
  const ids = new Set(p.map((s) => s.id));
  const indeg = new Map<StageId, number>();
  for (const s of p) indeg.set(s.id, s.needs.filter((n) => ids.has(n)).length);
  const queue = STAGE_IDS.filter((id) => indeg.get(id) === 0);
  const order: StageId[] = [];
  while (queue.length) {
    const id = queue.shift() as StageId;
    order.push(id);
    for (const s of p) {
      if (!s.needs.includes(id)) continue;
      const d = (indeg.get(s.id) ?? 0) - 1;
      indeg.set(s.id, d);
      if (d === 0) queue.push(s.id);
    }
  }
  return { order, cyclic: p.map((s) => s.id).filter((id) => !order.includes(id)) };
}

export function upstream(p: Pipeline, id: StageId): Set<StageId> {
  const seen = new Set<StageId>();
  const stack = [...(p.find((s) => s.id === id)?.needs ?? [])];
  while (stack.length) {
    const n = stack.pop() as StageId;
    if (seen.has(n)) continue;
    seen.add(n);
    stack.push(...(p.find((s) => s.id === n)?.needs ?? []));
  }
  return seen;
}

export function analyzePipeline(p: Pipeline): PipelineAnalysis {
  const issues: ValidationIssue[] = [];
  const has = (id: StageId) => p.some((s) => s.id === id);
  for (const s of p) {
    for (const n of s.needs) {
      if (n === s.id)
        issues.push({
          stage: s.id,
          severity: 'error',
          message: `${STAGE_INFO[s.id].label} depends on itself.`,
        });
      else if (!has(n))
        issues.push({
          stage: s.id,
          severity: 'error',
          message: `${STAGE_INFO[s.id].label} needs ${STAGE_INFO[n].label}, which is not in the pipeline.`,
        });
    }
  }
  const { order, cyclic } = topoSort(p);
  if (cyclic.length) {
    issues.push({
      severity: 'error',
      message: `Cycle: ${cyclic.map((c) => STAGE_INFO[c].label).join(', ')} wait on each other forever.`,
    });
  }
  if (!cyclic.length) {
    const up = (id: StageId) => upstream(p, id);
    const tested = (set: Set<StageId>) => set.has('unit-test') || set.has('integration-test');
    for (const s of p) {
      const u = up(s.id);
      if (s.id === 'image-scan' && !u.has('build-image'))
        issues.push({
          stage: s.id,
          severity: 'error',
          message: 'Image scan needs Build image upstream: there is nothing to scan yet.',
        });
      if (s.id === 'push-image' && !u.has('build-image'))
        issues.push({
          stage: s.id,
          severity: 'error',
          message: 'Push image needs Build image upstream.',
        });
      if (s.id === 'push-image' && has('image-scan') && !u.has('image-scan'))
        issues.push({
          stage: s.id,
          severity: 'error',
          message:
            'Push image runs before Image scan finishes, so a vulnerable image can reach the registry.',
        });
      if (s.id === 'smoke-test' && !u.has('deploy-staging'))
        issues.push({
          stage: s.id,
          severity: 'error',
          message: 'Smoke test needs Deploy staging upstream: there is nothing to test yet.',
        });
      if (s.id.startsWith('deploy-')) {
        if (!u.has('build-image'))
          issues.push({
            stage: s.id,
            severity: 'error',
            message: `${STAGE_INFO[s.id].label} has no Build image upstream, so it deploys an unknown artifact.`,
          });
        if (!tested(u))
          issues.push({
            stage: s.id,
            severity: 'error',
            message: `${STAGE_INFO[s.id].label} does not wait for tests, so failing code can ship.`,
          });
        if (has('push-image') && !u.has('push-image'))
          issues.push({
            stage: s.id,
            severity: 'error',
            message: `${STAGE_INFO[s.id].label} may start before the image is pushed, so the cluster cannot pull it.`,
          });
      }
      if (s.id === 'deploy-prod') {
        if (!u.has('deploy-staging'))
          issues.push({
            stage: s.id,
            severity: 'error',
            message: 'Deploy prod skips staging. Every release should run in staging first.',
          });
        if (!u.has('manual-approval') && !u.has('smoke-test'))
          issues.push({
            stage: s.id,
            severity: 'error',
            message: 'Deploy prod has no gate: add Smoke test or Manual approval upstream.',
          });
      }
      if (s.id === 'build-image' && has('lint') && !u.has('lint') && !tested(u)) {
        issues.push({
          stage: s.id,
          severity: 'warning',
          message:
            'Build image starts before any check passes. That is fine for speed, but deploys must still wait for tests.',
        });
      }
    }
    if (!has('deploy-prod'))
      issues.push({ severity: 'warning', message: 'There is no Deploy prod stage yet.' });
  }

  // Critical path: longest duration chain through the DAG.
  const finish = new Map<StageId, number>();
  const prev = new Map<StageId, StageId | null>();
  for (const id of order) {
    const s = p.find((x) => x.id === id) as PipelineStage;
    let best = 0;
    let from: StageId | null = null;
    for (const n of s.needs) {
      const f = finish.get(n) ?? 0;
      if (f > best) {
        best = f;
        from = n;
      }
    }
    finish.set(id, best + STAGE_INFO[id].seconds);
    prev.set(id, from);
  }
  let end: StageId | null = null;
  let wall = 0;
  for (const [id, f] of finish) {
    if (f > wall || end === null) {
      wall = f;
      end = id;
    }
  }
  const criticalPath: StageId[] = [];
  while (end) {
    criticalPath.unshift(end);
    end = prev.get(end) ?? null;
  }
  return {
    valid: !issues.some((i) => i.severity === 'error'),
    issues,
    order,
    criticalPath: cyclic.length ? [] : criticalPath,
    wallSeconds: cyclic.length ? 0 : wall,
    sequentialSeconds: p.reduce((a, s) => a + STAGE_INFO[s.id].seconds, 0),
  };
}

export interface RunStep {
  id: StageId;
  status: 'success' | 'failed' | 'skipped';
  start: number;
  end: number;
  reason?: string;
}

export function runPipeline(p: Pipeline, failing: StageId[]): RunStep[] {
  const { order, cyclic } = topoSort(p);
  const result = new Map<StageId, RunStep>();
  for (const id of order) {
    const s = p.find((x) => x.id === id) as PipelineStage;
    const deps = s.needs.map((n) => result.get(n)).filter((x): x is RunStep => !!x);
    const blocked = deps.find((d) => d.status !== 'success');
    const start = Math.max(0, ...deps.map((d) => d.end));
    if (blocked) {
      result.set(id, {
        id,
        status: 'skipped',
        start,
        end: start,
        reason: `skipped because ${STAGE_INFO[blocked.id].label} ${blocked.status === 'failed' ? 'failed' : 'was skipped'}`,
      });
      continue;
    }
    const end = start + STAGE_INFO[id].seconds;
    result.set(
      id,
      failing.includes(id)
        ? { id, status: 'failed', start, end, reason: 'injected failure' }
        : { id, status: 'success', start, end },
    );
  }
  for (const id of cyclic)
    result.set(id, {
      id,
      status: 'skipped',
      start: 0,
      end: 0,
      reason: 'never starts: part of a dependency cycle',
    });
  return p.map((s) => result.get(s.id) as RunStep);
}

export const PIPELINE_PRESETS: Record<
  'sequential' | 'parallel' | 'unsafe',
  { label: string; pipeline: Pipeline }
> = {
  sequential: {
    label: 'Everything in a line',
    pipeline: [
      { id: 'lint', needs: [] },
      { id: 'unit-test', needs: ['lint'] },
      { id: 'integration-test', needs: ['unit-test'] },
      { id: 'build-image', needs: ['integration-test'] },
      { id: 'image-scan', needs: ['build-image'] },
      { id: 'push-image', needs: ['image-scan'] },
      { id: 'deploy-staging', needs: ['push-image'] },
      { id: 'smoke-test', needs: ['deploy-staging'] },
      { id: 'manual-approval', needs: ['smoke-test'] },
      { id: 'deploy-prod', needs: ['manual-approval'] },
    ],
  },
  parallel: {
    label: 'Parallel checks',
    pipeline: [
      { id: 'lint', needs: [] },
      { id: 'unit-test', needs: [] },
      { id: 'integration-test', needs: [] },
      { id: 'build-image', needs: [] },
      { id: 'image-scan', needs: ['build-image'] },
      { id: 'push-image', needs: ['image-scan', 'lint', 'unit-test', 'integration-test'] },
      { id: 'deploy-staging', needs: ['push-image'] },
      { id: 'smoke-test', needs: ['deploy-staging'] },
      { id: 'manual-approval', needs: ['smoke-test'] },
      { id: 'deploy-prod', needs: ['manual-approval'] },
    ],
  },
  unsafe: {
    label: 'Fast but unsafe',
    pipeline: [
      { id: 'lint', needs: [] },
      { id: 'unit-test', needs: [] },
      { id: 'build-image', needs: [] },
      { id: 'push-image', needs: ['build-image'] },
      { id: 'deploy-staging', needs: ['push-image'] },
      { id: 'deploy-prod', needs: ['push-image'] },
    ],
  },
};
