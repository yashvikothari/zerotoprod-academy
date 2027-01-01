import axe from 'axe-core';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '../../src/store';
import { renderApp, resetStore } from '../helpers';

async function seriousViolations(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: {
      // jsdom has no layout or colours; contrast is covered by tests/a11y/contrast.test.ts.
      'color-contrast': { enabled: false },
    },
  });
  return results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

describe('accessibility (axe)', () => {
  beforeEach(resetStore);

  it('dashboard', async () => {
    const { container } = renderApp('/');
    await screen.findByRole('heading', { level: 1 });
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('track view', async () => {
    const { container } = renderApp('/tracks/databases');
    await screen.findByRole('heading', { level: 1, name: 'Databases & Storage' });
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('roadmap in both navigation modes', async () => {
    const { container, unmount } = renderApp('/path');
    await screen.findByRole('heading', { level: 1, name: 'Roadmap' });
    expect(await seriousViolations(container)).toEqual([]);
    unmount();
    useAppStore.getState().setNavMode('tracks');
    const second = renderApp('/path');
    await screen.findByRole('heading', { level: 1, name: 'Roadmap' });
    expect(await seriousViolations(second.container)).toEqual([]);
  });

  it('mini-labs list and a lab page', async () => {
    const { container, unmount } = renderApp('/labs');
    await screen.findByRole('heading', { level: 1, name: 'Production Mini-Labs' });
    expect(await seriousViolations(container)).toEqual([]);
    unmount();
    const lab = renderApp('/labs/lab-a-lock-storm');
    await screen.findByRole('region', { name: 'The 2 AM Lock Queue & Connection Storm' }, { timeout: 5000 });
    expect(await seriousViolations(lab.container)).toEqual([]);
  });

  it('readiness exam', async () => {
    const { container } = renderApp('/exam');
    await screen.findByRole('heading', { level: 1, name: 'Production Readiness Exam' });
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('lesson in the Mental Model view', async () => {
    const { container } = renderApp('/tracks/sre/golden-signals-slos');
    await screen.findByRole('heading', { level: 1, name: 'Golden Signals, SLOs, Error Budgets & Burn-Rate Alerts' });
    expect(await seriousViolations(container)).toEqual([]);
  });

  it.each([
    [
      'devops/linux-fundamentals',
      'Linux Fundamentals: Processes, Ports, Permissions, systemd',
      'Linux Sandbox',
    ],
    ['databases/indexes-query-plans', 'Indexes & Query Plans', 'Query Plan Analyzer'],
    ['databases/replication-pitr', 'Replication, Failover & PITR Backups', 'RPO/RTO Calculator'],
    ['devops/progressive-rollouts', 'Blue-Green & Canary Rollouts', 'Rollout Simulator'],
  ])('lesson %s (one per tier)', async (ref, title, widget) => {
    const { container } = renderApp(`/tracks/${ref}#lab`);
    await screen.findByRole('heading', { level: 1, name: title });
    await screen.findByRole('region', { name: widget }, { timeout: 5000 });
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('tool page', async () => {
    const { container } = renderApp('/tools/query-plan-analyzer');
    await screen.findByRole('region', { name: 'Query Plan Analyzer' });
    expect(await seriousViolations(container)).toEqual([]);
  });

  it.each([
    'pool-simulator',
    'rpo-rto-calculator',
    'cache-simulator',
    'dockerfile-optimizer',
    'pipeline-builder',
    'rollout-simulator',
  ])('tool page %s', async (id) => {
    const { container } = renderApp(`/tools/${id}`);
    await screen.findByRole('heading', { level: 1 });
    await screen.findAllByRole('button', { name: /Model limits/ }, { timeout: 5000 });
    expect(await seriousViolations(container)).toEqual([]);
  });
});
