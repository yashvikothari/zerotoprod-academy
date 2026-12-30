import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '../../src/store';
import { renderApp, resetStore } from '../helpers';

const ref = 'databases/indexes-query-plans';

describe('lesson player', () => {
  beforeEach(resetStore);

  it('renders the five sections in order', async () => {
    renderApp(`/tracks/databases/indexes-query-plans`);
    await screen.findByRole('heading', { level: 1, name: 'Indexes & Query Plans' });
    const h2 = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent ?? '');
    const idx = [
      '1. Why it exists',
      '2. How PostgreSQL',
      '3. Hands-on',
      '4. Production trap',
      '5. Quick Check',
    ].map((t) => h2.findIndex((x) => x.startsWith(t)));
    expect(idx.every((i) => i >= 0)).toBe(true);
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
    expect(screen.getByRole('navigation', { name: 'Lesson sections' })).toBeInTheDocument();
  });

  it('records widget use when the learner interacts with the analyzer', async () => {
    const user = userEvent.setup();
    renderApp(`/tracks/databases/indexes-query-plans`);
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
