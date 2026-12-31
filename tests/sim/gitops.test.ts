import { describe, expect, it } from 'vitest';
import {
  BASE_VALUES,
  CATALOG_CHART,
  deepMerge,
  desired,
  initGitOps,
  reduceGitOps,
  render,
  status,
  type GitOpsAction,
  type GitOpsState,
} from '../../src/sim/devops/gitops';

const apply = (s: GitOpsState, ...a: GitOpsAction[]) => a.reduce(reduceGitOps, s);
const drift: GitOpsAction = {
  type: 'kubectl-edit',
  resource: 'Deployment/catalog-svc',
  field: 'spec.replicas',
  value: '9',
};

describe('GitOps simulator', () => {
  it('renders values, release name and defaults', () => {
    const r = render(CATALOG_CHART, deepMerge(BASE_VALUES, { replicaCount: 4 }), 'catalog-prod');
    const d = r.manifests['Deployment/catalog-svc']!;
    expect(d['spec.replicas']).toBe('4');
    expect(d['spec.template.spec.containers[0].resources.requests.cpu']).toBe('250m');
    expect(d['metadata.labels.release']).toBe('catalog-prod');
    expect(r.warnings).toEqual([]);
  });

  it('renders <no value> with a warning for missing values', () => {
    const r = render(
      { name: 'x', templates: { 'ConfigMap/x': { 'data.A': '{{ .Values.missing }}' } } },
      {},
      'r',
    );
    expect(r.manifests['ConfigMap/x']?.['data.A']).toBe('<no value>');
    expect(r.warnings[0]).toMatch(/not set/);
  });

  it('applies production overrides on top of defaults', () => {
    expect(desired(initGitOps())['Deployment/catalog-svc']?.['spec.replicas']).toBe('4');
  });

  it('keeps manual drift without selfHeal and reverts it with selfHeal', () => {
    const noHeal = apply(initGitOps({ automated: true, selfHeal: false, prune: false }), drift, {
      type: 'wait',
    });
    expect(status(noHeal)).toBe('OutOfSync');
    const heal = apply(initGitOps({ automated: true, selfHeal: true, prune: false }), drift, {
      type: 'wait',
    });
    expect(status(heal)).toBe('Synced');
  });

  it('applies new commits automatically, and waits for a manual sync otherwise', () => {
    const commit: GitOpsAction = {
      type: 'commit-values',
      values: { replicaCount: 6, image: { tag: 'v2' } },
      message: 'scale',
    };
    const auto = apply(initGitOps(), commit, { type: 'wait' });
    expect(auto.live['Deployment/catalog-svc']?.['spec.replicas']).toBe('6');
    const manual = apply(initGitOps({ automated: false, selfHeal: false, prune: false }), commit, {
      type: 'wait',
    });
    expect(status(manual)).toBe('OutOfSync');
    expect(status(apply(manual, { type: 'manual-sync', prune: false }))).toBe('Synced');
  });

  it('only deletes resources removed from Git when prune is on', () => {
    const removed = apply(
      initGitOps(),
      { type: 'remove-resource', resource: 'ConfigMap/catalog-flags' },
      { type: 'wait' },
    );
    expect(removed.live['ConfigMap/catalog-flags']).toBeDefined();
    expect(status(removed)).toBe('OutOfSync');
    const pruned = apply(
      removed,
      { type: 'set-policy', policy: { automated: true, selfHeal: false, prune: true } },
      { type: 'wait' },
    );
    expect(pruned.live['ConfigMap/catalog-flags']).toBeUndefined();
    expect(status(pruned)).toBe('Synced');
  });
});
