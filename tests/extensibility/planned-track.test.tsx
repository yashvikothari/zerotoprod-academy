import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { TRACKS } from '../../src/content/registry';
import { computePrs } from '../../src/domain/prs';
import { renderApp, resetStore } from '../helpers';

describe('a planned track (SRE today)', () => {
  beforeEach(resetStore);

  it('renders as a stub everywhere without errors or dead links', async () => {
    renderApp('/');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByText('2 of 6 tracks live')).toBeInTheDocument();
    renderApp('/tracks/sre');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Site Reliability Engineering' }),
    ).toBeInTheDocument();
    expect(screen.queryAllByRole('link', { name: /SLIs, SLOs/ })).toHaveLength(0);
  });

  it('is excluded from the readiness score and from the Tools Hub', async () => {
    expect(computePrs(TRACKS, {}).liveCount).toBe(2);
    renderApp('/tools');
    await screen.findByRole('heading', { level: 1, name: 'Tools Hub' });
    expect(
      screen.queryByRole('heading', { name: 'Site Reliability Engineering' }),
    ).not.toBeInTheDocument();
  });
});
