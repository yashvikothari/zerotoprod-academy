/**
 * R15.4: shipping a track is a data change. SRE is replaced by a one-lesson fixture track through
 * content and catalog modules only; every UI component is the real one.
 */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TRACKS } from '../../src/content/registry';
import { computePrs } from '../../src/domain/prs';
import { search } from '../../src/domain/search';
import { searchItems } from '../../src/features/search/searchIndex';
import { useAppStore } from '../../src/store';
import { renderApp, resetStore } from '../helpers';

vi.mock('../../src/content/tracks', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/content/tracks')>();
  const { sreAvailable } = await import('../fixtures/fixtureTrack');
  return {
    TRACK_DEFINITIONS: actual.TRACK_DEFINITIONS.map((t) => (t.id === 'sre' ? sreAvailable : t)),
  };
});
vi.mock('../../src/content/glossary', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/content/glossary')>();
  const { fixtureTerm } = await import('../fixtures/fixtureTrack');
  return {
    GLOSSARY_TERMS: [...actual.GLOSSARY_TERMS.filter((g) => !g.trackIds.includes('sre')), fixtureTerm],
  };
});
vi.mock('../../src/widgets/catalog', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/widgets/catalog')>();
  const { fixtureWidget } = await import('../fixtures/fixtureTrack');
  return { WIDGETS: [...actual.WIDGETS.filter((w) => w.trackId !== 'sre'), fixtureWidget] };
});
vi.mock('../../src/content/path', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/content/path')>();
  const START_FROM_ZERO = [
    ...actual.START_FROM_ZERO.filter((e) => !('ref' in e && e.ref.startsWith('sre/'))),
    { ref: 'sre/slis-slos-error-budgets' as const },
  ];
  return {
    START_FROM_ZERO,
    PATH_REFS: START_FROM_ZERO.flatMap((e) => ('ref' in e ? [e.ref] : [])),
  };
});

describe('a track shipped as data', () => {
  beforeEach(resetStore);

  it('counts toward the readiness score and coverage badge', async () => {
    const user = userEvent.setup();
    expect(computePrs(TRACKS, {}).liveCount).toBe(6);
    renderApp('/');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByText('6 of 6 tracks live')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '6 Tracks (By Domain)' }));
    expect(
      screen.getByRole('img', { name: /Site Reliability Engineering: 0 of 1 lessons complete/ }),
    ).toBeInTheDocument();
  });

  it('lists the lesson in the track view and plays it with its widget', async () => {
    const user = userEvent.setup();
    renderApp('/tracks/sre');
    expect(await screen.findByRole('link', { name: /SLIs, SLOs & Error Budgets/ })).toHaveAttribute(
      'href',
      '/tracks/sre/slis-slos-error-budgets',
    );
    useAppStore.getState().setLessonView('lab');
    renderApp('/tracks/sre/slis-slos-error-budgets');
    const widget = await screen.findByRole('region', { name: 'Error Budget Meter' });
    await user.click(within(widget).getByRole('button', { name: 'Tighten SLO' }));
    expect(useAppStore.getState().lessons['sre/slis-slos-error-budgets']?.widgetUsed).toBe(true);
  });

  it('shows the widget in the Tools Hub and makes everything searchable', async () => {
    renderApp('/tools');
    expect(await screen.findByRole('link', { name: /Error Budget Meter/ })).toHaveAttribute(
      'href',
      '/tools/error-budget-meter',
    );
    const kinds = search(searchItems(), 'error budget').map((h) => h.kind);
    expect(kinds).toEqual(expect.arrayContaining(['lesson', 'term', 'tool']));
  });
});
