import axe from 'axe-core';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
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

  it('planned track view', async () => {
    const { container } = renderApp('/tracks/sre');
    await screen.findByRole('heading', { level: 1, name: 'Site Reliability Engineering' });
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
    const { container } = renderApp(`/tracks/${ref}`);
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
