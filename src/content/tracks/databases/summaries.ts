import type { LessonSummary } from '../../schema';

/**
 * Eagerly loaded lesson summaries for the Databases track. Full lessons are lazy-loaded.
 * Lessons 1.1, 1.2 and 1.4 to 1.8 are added in Phase 5 (tasks 18 to 24). When 1.1 lands,
 * add 'databases/relational-modeling' to the prerequisites below.
 */
export const indexesQueryPlansSummary: LessonSummary = {
  id: 'indexes-query-plans',
  trackId: 'databases',
  title: 'Indexes & Query Plans',
  summary:
    'Why the database sometimes reads the whole table, and how the right index makes a query 300x cheaper.',
  tier: 'intermediate',
  minutes: 35,
  tags: ['postgresql', 'performance', 'explain', 'b-tree', 'seq scan', 'index scan'],
  prerequisites: [],
  questionCount: 5,
};

export const databasesLessonIndex: LessonSummary[] = [indexesQueryPlansSummary];
