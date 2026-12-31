import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '../../src/store';
import { renderApp, resetStore } from '../helpers';

const ref = 'databases/indexes-query-plans';

describe('lesson player', () => {
  beforeEach(resetStore);

  it('renders the five sections in order across the Mental Model and Practice Lab views', async () => {
    const user = userEvent.setup();
    renderApp(`/tracks/databases/indexes-query-plans`);
    await screen.findByRole('heading', { level: 1, name: 'Indexes & Query Plans' });
    const h2 = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent ?? '');
    const mental = h2();
    expect(mental.findIndex((x) => x.startsWith('1. Why it exists'))).toBeGreaterThanOrEqual(0);
    expect(mental.findIndex((x) => x.startsWith('2. How PostgreSQL'))).toBeGreaterThan(
      mental.findIndex((x) => x.startsWith('1. Why it exists')),
    );
    expect(mental.some((x) => x.startsWith('5. Quick Check'))).toBe(false);
    expect(screen.getByText('Stage 4 of 6: Parallel Telemetry & Data')).toBeInTheDocument();

    await user.click(
      within(screen.getByRole('group', { name: 'Lesson view' })).getByRole('button', {
        name: /Practice Lab/,
      }),
    );
    expect(useAppStore.getState().settings.lessonView).toBe('lab');
    const lab = h2();
    const idx = ['3. Hands-on', '4. Production trap', '5. Quick Check'].map((t) =>
      lab.findIndex((x) => x.startsWith(t)),
    );
    expect(idx.every((i) => i >= 0)).toBe(true);
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
    expect(lab.some((x) => x.startsWith('1. Why it exists'))).toBe(false);
    expect(screen.getByRole('navigation', { name: 'Lesson sections' })).toBeInTheDocument();
  });

  it('opens the Practice Lab when a link targets one of its sections', async () => {
    renderApp(`/tracks/databases/indexes-query-plans#check`);
    expect(await screen.findByRole('heading', { level: 2, name: '5. Quick Check' })).toBeInTheDocument();
    expect(useAppStore.getState().settings.lessonView).toBe('lab');
  });

  it('records widget use when the learner interacts with the analyzer', async () => {
    const user = userEvent.setup();
    renderApp(`/tracks/databases/indexes-query-plans#lab`);
    const widget = await screen.findByRole('region', { name: 'Query Plan Analyzer' });
    expect(useAppStore.getState().lessons[ref]?.widgetUsed ?? false).toBe(false);
    await user.click(within(widget).getByRole('button', { name: 'Admin status filter' }));
    expect(useAppStore.getState().lessons[ref]?.widgetUsed).toBe(true);
    expect(
      within(widget).getAllByText(/Bitmap Heap Scan using idx_orders_status/).length,
    ).toBeGreaterThan(0);
  });

  it('shows a glossary popover from lesson text', async () => {
    const user = userEvent.setup();
    renderApp(`/tracks/databases/indexes-query-plans`);
    await screen.findByRole('heading', { level: 1 });
    const term = screen.getAllByRole('button', { name: 'query planner' })[0]!;
    await user.click(term);
    expect(term).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/decides how to run a query/)).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(term).toHaveAttribute('aria-expanded', 'false');
  });

  it('marks the lesson complete and awards tier XP once eligible', async () => {
    const s = useAppStore.getState();
    s.recordWidgetUse(ref);
    for (const id of [
      'q1-seq-vs-index',
      'q2-leftmost-prefix',
      'q3-index-only',
      'q4-plan-pipeline',
      'q5-pages',
    ]) {
      useAppStore.getState().submitAnswer(ref, id, true);
    }
    renderApp(`/tracks/databases/indexes-query-plans`);
    expect(await screen.findByText(/Lesson complete! \+150 XP/)).toBeInTheDocument();
    expect(useAppStore.getState().lessons[ref]?.completedAt).toBeDefined();
  });
});

describe('lesson extras', () => {
  beforeEach(resetStore);

  it('lists missing prerequisites with links, without blocking the lesson', async () => {
    renderApp('/tracks/databases/acid-transactions#lab');
    const note = await screen.findByRole('note');
    expect(
      within(note).getByRole('link', { name: 'Relational Modeling & Normalization' }),
    ).toHaveAttribute('href', '/tracks/databases/relational-modeling');
    expect(await screen.findByRole('region', { name: 'Transaction Timeline' })).toBeInTheDocument();
  });

  it('suggests a backup export after every fifth completed lesson', async () => {
    const done = {
      widgetUsed: true,
      completedAt: '2026-01-01T00:00:00.000Z',
      quiz: {},
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    useAppStore.setState({
      lessons: {
        'devops/linux-fundamentals': done,
        'devops/git-workflows': done,
        'databases/relational-modeling': done,
        'databases/acid-transactions': done,
      },
    });
    const s = useAppStore.getState();
    s.recordWidgetUse(ref);
    for (const id of [
      'q1-seq-vs-index',
      'q2-leftmost-prefix',
      'q3-index-only',
      'q4-plan-pipeline',
      'q5-pages',
    ]) {
      useAppStore.getState().submitAnswer(ref, id, true);
    }
    renderApp('/tracks/databases/indexes-query-plans');
    expect(await screen.findByText(/5 lessons done/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export progress' })).toBeInTheDocument();
  });
});

describe('tools hub', () => {
  beforeEach(resetStore);

  it('lists the analyzer and awards first-use XP on the tool page', async () => {
    const user = userEvent.setup();
    renderApp('/tools');
    expect(await screen.findByRole('link', { name: /Query Plan Analyzer/ })).toHaveAttribute(
      'href',
      '/tools/query-plan-analyzer',
    );
    renderApp('/tools/query-plan-analyzer');
    const widgets = await screen.findAllByRole('region', { name: 'Query Plan Analyzer' });
    await user.click(within(widgets[0]!).getByRole('button', { name: 'Weekly report' }));
    expect(useAppStore.getState().xp.awarded['tool:query-plan-analyzer:first']).toBe(true);
  });
});
