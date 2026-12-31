import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Question } from '../../src/content/schema';
import { QuestionView } from '../../src/features/quiz/QuestionView';
import { useAppStore } from '../../src/store';
import { renderWithRouter, resetStore } from '../helpers';

const ref = 'databases/indexes-query-plans' as const;
const single: Question = {
  id: 'q-single',
  type: 'single',
  prompt: [{ type: 'p', text: 'Pick B' }],
  options: [
    { id: 'a', text: 'Option A' },
    { id: 'b', text: 'Option B' },
  ],
  correct: 'b',
  hints: ['First nudge', 'Second concept', 'Third near-answer'],
  explanation: [{ type: 'p', text: 'B is right because reasons.' }],
};
const numeric: Question = {
  id: 'q-num',
  type: 'numeric',
  prompt: [{ type: 'p', text: 'How many?' }],
  answer: 31250,
  tolerance: 500,
  unit: 'pages',
  hints: ['h1', 'h2', 'h3'],
  explanation: [{ type: 'p', text: 'Because maths.' }],
};
const order: Question = {
  id: 'q-order',
  type: 'order',
  prompt: [{ type: 'p', text: 'Order them' }],
  items: [
    { id: 'two', text: 'Second' },
    { id: 'one', text: 'First' },
  ],
  correctOrder: ['one', 'two'],
  hints: ['h1', 'h2', 'h3'],
  explanation: [{ type: 'p', text: 'One then two.' }],
};

describe('QuestionView', () => {
  beforeEach(resetStore);

  it('reveals hints one tier at a time, up to three', async () => {
    const user = userEvent.setup();
    renderWithRouter(<QuestionView lessonRef={ref} question={single} index={0} />);
    await user.click(screen.getByRole('button', { name: 'Show hint 1 of 3' }));
    expect(screen.getByText('First nudge')).toBeInTheDocument();
    expect(screen.queryByText('Second concept')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show hint 2 of 3' }));
    await user.click(screen.getByRole('button', { name: 'Show hint 3 of 3' }));
    expect(screen.getByText('Third near-answer')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Show hint/ })).not.toBeInTheDocument();
    expect(useAppStore.getState().lessons[ref]?.quiz['q-single']?.hintsUsed).toBe(3);
  });

  it('allows a retry after a wrong answer and gives no first-try XP', async () => {
    const user = userEvent.setup();
    renderWithRouter(<QuestionView lessonRef={ref} question={single} index={0} />);
    await user.click(screen.getByLabelText('Option A'));
    await user.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(screen.getByText(/Not quite/)).toBeInTheDocument();
    await user.click(screen.getByLabelText('Option B'));
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('Correct')).toBeInTheDocument();
    expect(screen.getByText('B is right because reasons.')).toBeInTheDocument();
    expect(useAppStore.getState().xp.total).toBe(0);
  });

  it('awards first-try XP reduced by hints', async () => {
    const user = userEvent.setup();
    renderWithRouter(<QuestionView lessonRef={ref} question={single} index={0} />);
    await user.click(screen.getByRole('button', { name: 'Show hint 1 of 3' }));
    await user.click(screen.getByLabelText('Option B'));
    await user.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(screen.getByText(/\+15 XP, first try/)).toBeInTheDocument();
    expect(useAppStore.getState().xp.total).toBe(15);
  });

  it('accepts numeric answers within tolerance, including thousands separators', async () => {
    const user = userEvent.setup();
    renderWithRouter(<QuestionView lessonRef={ref} question={numeric} index={0} />);
    await user.type(screen.getByLabelText(/Your answer/), '31,000');
    await user.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(screen.getByText('Correct')).toBeInTheDocument();
  });

  it('reorders with move buttons (no drag required)', async () => {
    const user = userEvent.setup();
    renderWithRouter(<QuestionView lessonRef={ref} question={order} index={0} />);
    await user.click(screen.getByRole('button', { name: 'Move "First" up' }));
    await user.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(screen.getByText('Correct')).toBeInTheDocument();
  });
});
