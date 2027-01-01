import { describe, expect, it } from 'vitest';
import { WIDGETS } from '../../src/widgets/registry';
import * as db from '../../src/widgets/databases/states';
import * as ops from '../../src/widgets/devops/states';
import { PRESET_DESIGNS } from '../../src/sim/databases/normalization';
import { DEFAULT_BLOAT_CONFIG } from '../../src/sim/databases/mvccBloat';
import { DEFAULT_POOL_CONFIG } from '../../src/sim/databases/poolSim';
import { DEFAULT_RECOVERY_CONFIG } from '../../src/sim/databases/rpoRto';
import { DEFAULT_CACHE_CONFIG } from '../../src/sim/databases/cacheSim';
import { NAIVE_DOCKERFILE, PIPELINE_PRESETS } from './engineDefaults';
import { DEFAULT_CLUSTER_SPEC } from '../../src/sim/devops/cluster';
import { DEFAULT_HPA_CONFIG } from '../../src/sim/devops/hpaPdb';
import { DEFAULT_ROLLOUT_CONFIG } from '../../src/sim/devops/rollout';

describe('widget catalog', () => {
  it('has 33 widgets with unique ids, valid defaults and 18 standalone tools', () => {
    expect(WIDGETS).toHaveLength(33);
    expect(new Set(WIDGETS.map((w) => w.id)).size).toBe(33);
    for (const w of WIDGETS)
      expect(w.stateSchema.safeParse(w.defaultState).success, w.id).toBe(true);
    expect(
      WIDGETS.filter((w) => w.standaloneTool)
        .map((w) => w.id)
        .sort(),
    ).toEqual([
      'cache-simulator',
      'cardinality-simulator',
      'cidr-calculator',
      'config-fixer',
      'dockerfile-optimizer',
      'finops-hunter',
      'iam-trimmer',
      'log-triage-drill',
      'packet-path-builder',
      'pipeline-builder',
      'pool-simulator',
      'postmortem-builder',
      'query-plan-analyzer',
      'rollout-simulator',
      'rpo-rto-calculator',
      'security-gatekeeper',
      'slo-calculator',
      'threat-model-mapper',
    ]);
  });

  it('rejects malformed pasted inputs', () => {
    for (const w of WIDGETS) {
      expect(w.stateSchema.safeParse({ nonsense: true }).success, w.id).toBe(false);
      expect(w.stateSchema.safeParse(null).success, w.id).toBe(false);
    }
  });
});

describe('widget defaults stay in sync with engine defaults', () => {
  it('databases', () => {
    expect(db.DEFAULT_NORMALIZATION_STATE).toEqual(PRESET_DESIGNS.sheet);
    expect(db.DEFAULT_BLOAT_STATE).toEqual(DEFAULT_BLOAT_CONFIG);
    expect(db.DEFAULT_POOL_STATE).toEqual(DEFAULT_POOL_CONFIG);
    expect(db.DEFAULT_RECOVERY_STATE).toEqual(DEFAULT_RECOVERY_CONFIG);
    expect(db.DEFAULT_CACHE_STATE).toEqual(DEFAULT_CACHE_CONFIG);
  });

  it('devops', () => {
    expect(ops.DEFAULT_DOCKERFILE_STATE.text).toBe(NAIVE_DOCKERFILE);
    expect(ops.DEFAULT_PIPELINE_STATE.stages).toEqual(PIPELINE_PRESETS.unsafe.pipeline);
    expect(ops.DEFAULT_CLUSTER_STATE).toEqual(DEFAULT_CLUSTER_SPEC);
    expect(ops.DEFAULT_SCALING_STATE.hpa).toEqual(DEFAULT_HPA_CONFIG);
    expect(ops.DEFAULT_ROLLOUT_STATE).toEqual(DEFAULT_ROLLOUT_CONFIG);
  });
});
