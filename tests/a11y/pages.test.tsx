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

  it('lesson', async () => {
    const { container } = renderApp('/tracks/databases/indexes-query-plans');
    await screen.findByRole('heading', { level: 1, name: 'Indexes & Query Plans' });
    await screen.findByRole('region', { name: 'Query Plan Analyzer' });
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('tool page', async () => {
    const { container } = renderApp('/tools/query-plan-analyzer');
    await screen.findByRole('region', { name: 'Query Plan Analyzer' });
    expect(await seriousViolations(container)).toEqual([]);
  });
});
