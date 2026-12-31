/**
 * Fixture: the SRE track switched from `planned` to `available` with one lesson and one widget.
 * The extensibility test mocks only content and catalog modules with this data (R15.4).
 */
import { z } from 'zod';
import type { AvailableTrack, GlossaryTerm, Lesson, LessonSummary } from '../../src/content/schema';
import type { WidgetMeta } from '../../src/widgets/types';
import { sreTrack } from '../../src/content/tracks/sre';

export const fixtureStateSchema = z.object({ slo: z.number().min(90).max(100) });

export const fixtureSummary: LessonSummary = {
  id: 'slis-slos-error-budgets',
  trackId: 'sre',
  title: 'SLIs, SLOs & Error Budgets',
  summary: 'Define reliable enough in numbers users feel.',
  tier: 'beginner',
  minutes: 30,
  tags: ['slo', 'error budget'],
  prerequisites: [],
  questionCount: 3,
  stage: 4,
  symptoms: ['slo-timeout'],
};

const q = (id: string): Lesson['quickCheck'][number] => ({
  id,
  type: 'single',
  prompt: [{ type: 'p', text: `Question ${id}` }],
  options: [
    { id: 'a', text: 'Right' },
    { id: 'b', text: 'Wrong' },
  ],
  correct: 'a',
  hints: ['h1', 'h2', 'h3'],
  explanation: [{ type: 'p', text: 'Because.' }],
});

export const fixtureLesson: Lesson = {
  ...fixtureSummary,
  mentalModel: {
    headline: 'Reliability is a budget you spend.',
    body: [{ type: 'p', text: 'An [[error-budget]] is what your SLO allows you to fail.' }],
  },
  diagram: {
    kind: 'flow',
    title: 'From SLI to error budget',
    description: 'An SLI is measured, compared with the SLO, and the gap is the error budget.',
    nodes: [
      { id: 'sli', label: 'SLI', row: 0, col: 0 },
      { id: 'slo', label: 'SLO', row: 0, col: 1 },
    ],
    edges: [{ from: 'sli', to: 'slo', label: 'compare' }],
  },
  widget: {
    widgetId: 'error-budget-meter',
    intro: [{ type: 'p', text: 'Change the SLO.' }],
    tasks: ['Tighten the SLO.'],
  },
  trap: {
    title: 'The 100% SLO',
    scenario: [{ type: 'p', text: 'A team promises 100%.' }],
    symptom: [{ type: 'p', text: 'No releases ever ship.' }],
    rootCause: [{ type: 'p', text: 'There is no error budget to spend.' }],
    fix: [{ type: 'p', text: 'Pick 99.9%.' }],
    prevention: [{ type: 'p', text: 'Agree on SLOs with the business.' }],
  },
  quickCheck: [q('q1'), q('q2'), q('q3')],
  glossaryTerms: ['error-budget'],
};

export const fixtureTerm: GlossaryTerm = {
  id: 'error-budget',
  term: 'Error budget',
  aliases: [],
  trackIds: ['sre'],
  definition: 'The amount of unreliability an SLO allows.',
  related: [],
};

export const sreAvailable: AvailableTrack = {
  id: sreTrack.id,
  order: sreTrack.order,
  title: sreTrack.title,
  shortTitle: sreTrack.shortTitle,
  description: sreTrack.description,
  icon: sreTrack.icon,
  status: 'available',
  lessonIndex: [fixtureSummary],
  loadLessons: async () => [fixtureLesson],
};

export const fixtureWidget: WidgetMeta = {
  id: 'error-budget-meter',
  trackId: 'sre',
  title: 'Error Budget Meter',
  description: 'Turn an SLO into minutes of allowed downtime.',
  lessonRef: 'sre/slis-slos-error-budgets',
  standaloneTool: true,
  stateSchema: fixtureStateSchema,
  defaultState: { slo: 99.9 },
  load: () => import('./FixtureWidget'),
};
