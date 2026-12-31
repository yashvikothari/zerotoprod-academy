/**
 * Every track is live today, so this test switches SRE back to `planned` through the content
 * modules only, and checks that a planned track still renders as a stub without dead links.
 */
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TRACKS } from '../../src/content/registry';
import { computePrs } from '../../src/domain/prs';
import { renderApp, resetStore } from '../helpers';

vi.mock('../../src/content/tracks', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/content/tracks')>();
  return {
    TRACK_DEFINITIONS: actual.TRACK_DEFINITIONS.map((t) =>
      t.id === 'sre' && t.status === 'available'
        ? {
            id: t.id,
            order: t.order,
            title: t.title,
            shortTitle: t.shortTitle,
            description: t.description,
            icon: t.icon,
            status: 'planned' as const,
            plannedSprint: 3 as const,
            outline: t.lessonIndex,
          }
        : t,
    ),
  };
});
vi.mock('../../src/widgets/catalog', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/widgets/catalog')>();
  return { WIDGETS: actual.WIDGETS.filter((w) => w.trackId !== 'sre') };
});
vi.mock('../../src/content/glossary', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/content/glossary')>();
  return { GLOSSARY_TERMS: actual.GLOSSARY_TERMS.filter((g) => !g.trackIds.includes('sre')) };
});
vi.mock('../../src/content/path', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/content/path')>();
  const START_FROM_ZERO = [
    ...actual.START_FROM_ZERO.filter((e) => !('ref' in e && e.ref.startsWith('sre/'))),
    { plannedTrack: 'sre' as const },
  ];
  return {
    START_FROM_ZERO,
    PATH_REFS: START_FROM_ZERO.flatMap((e) => ('ref' in e ? [e.ref] : [])),
  };
});

describe('a planned track (SRE switched back to planned)', () => {
  beforeEach(resetStore);

  it('renders as a stub everywhere without errors or dead links', async () => {
    renderApp('/');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByText('5 of 6 tracks live')).toBeInTheDocument();
    renderApp('/tracks/sre');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Site Reliability Engineering' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Coming in Sprint 3/).length).toBeGreaterThan(0);
    expect(screen.queryAllByRole('link', { name: /Golden Signals, SLOs/ })).toHaveLength(0);
  });

  it('is excluded from the readiness score and from the Tools Hub', async () => {
    expect(computePrs(TRACKS, {}).liveCount).toBe(5);
    renderApp('/tools');
    await screen.findByRole('heading', { level: 1, name: 'Tools Hub' });
    expect(
      screen.queryByRole('heading', { name: 'Site Reliability Engineering' }),
    ).not.toBeInTheDocument();
  });
});
