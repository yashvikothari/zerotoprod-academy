import { describe, expect, it } from 'vitest';
import {
  analyzePipeline,
  PIPELINE_PRESETS,
  runPipeline,
  topoSort,
} from '../../src/sim/devops/pipeline';

describe('pipeline builder', () => {
  it('accepts the safe presets and computes wall time from the critical path', () => {
    const seq = analyzePipeline(PIPELINE_PRESETS.sequential.pipeline);
    const par = analyzePipeline(PIPELINE_PRESETS.parallel.pipeline);
    expect(seq.valid && par.valid).toBe(true);
    expect(seq.wallSeconds).toBe(seq.sequentialSeconds);
    expect(par.wallSeconds).toBeLessThan(seq.wallSeconds);
    expect(par.criticalPath[0]).toBe('build-image');
    expect(par.criticalPath.at(-1)).toBe('deploy-prod');
  });

  it('rejects deploys without tests, staging or a gate', () => {
    const a = analyzePipeline(PIPELINE_PRESETS.unsafe.pipeline);
    expect(a.valid).toBe(false);
    const text = a.issues.map((i) => i.message).join('\n');
    expect(text).toMatch(/does not wait for tests/);
    expect(text).toMatch(/skips staging/);
    expect(text).toMatch(/no gate/);
  });

  it('detects cycles and missing dependencies', () => {
    const cyc = [
      { id: 'lint' as const, needs: ['unit-test' as const] },
      { id: 'unit-test' as const, needs: ['lint' as const] },
    ];
    expect(topoSort(cyc).cyclic.sort()).toEqual(['lint', 'unit-test']);
    expect(analyzePipeline(cyc).issues.some((i) => /Cycle/.test(i.message))).toBe(true);
    expect(
      analyzePipeline([{ id: 'deploy-prod', needs: ['smoke-test'] }]).issues[0]?.message,
    ).toMatch(/not in the pipeline/);
  });

  it('skips everything downstream of an injected failure', () => {
    const run = runPipeline(PIPELINE_PRESETS.parallel.pipeline, ['unit-test']);
    const by = Object.fromEntries(run.map((r) => [r.id, r.status]));
    expect(by['unit-test']).toBe('failed');
    expect(by['image-scan']).toBe('success');
    expect(by['push-image']).toBe('skipped');
    expect(by['deploy-prod']).toBe('skipped');
  });

  it('starts each stage when its slowest dependency ends', () => {
    const run = runPipeline(PIPELINE_PRESETS.parallel.pipeline, []);
    const push = run.find((r) => r.id === 'push-image');
    expect(push?.start).toBe(330); // build 240 + scan 90 beats integration tests at 300
  });
});
