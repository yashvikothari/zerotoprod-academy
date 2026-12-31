import { describe, expect, it } from 'vitest';
import type { AvailableTrack, LessonSummary, PlannedTrack } from '../../src/content/schema';
import { computePrs, prsBand, questionMastery, trackScore } from '../../src/domain/prs';
import type { ProgressMap } from '../../src/domain/progressTypes';

const lesson = (id: string, tier: LessonSummary['tier'], questionCount = 2): LessonSummary => ({
  id,
  trackId: 'databases',
  title: id,
  summary: id,
  tier,
  minutes: 10,
  tags: [],
  prerequisites: [],
  questionCount,
  stage: 1,
  symptoms: [],
});

const db: AvailableTrack = {
  id: 'databases',
  order: 1,
  title: 'DB',
  shortTitle: 'DB',
  description: '',
  icon: 'database',
  status: 'available',
  lessonIndex: [lesson('a', 'beginner'), lesson('b', 'production')],
  loadLessons: async () => [],
};
const emptyAvailable: AvailableTrack = { ...db, id: 'devops', lessonIndex: [] };
const planned: PlannedTrack = {
  id: 'sre',
  order: 6,
  title: 'SRE',
  shortTitle: 'SRE',
  description: '',
  icon: 'activity',
  status: 'planned',
  plannedSprint: 3,
  outline: [{ ...lesson('x', 'beginner', 0), trackId: 'sre' }],
};

const rec = (firstTryCorrect: boolean, hintsUsed = 0) => ({
  attempts: 1,
  hintsUsed,
  firstTryCorrect,
  correct: true,
});

describe('production readiness score', () => {
  it('weights hints in question mastery', () => {
    expect(questionMastery(rec(true, 0))).toBe(1);
    expect(questionMastery(rec(true, 2))).toBe(0.5);
    expect(questionMastery(rec(true, 3))).toBe(0.25);
    expect(questionMastery(rec(false))).toBe(0);
    expect(questionMastery(undefined)).toBe(0);
  });

  it('is 0 with no progress and never NaN', () => {
    const r = computePrs([db, emptyAvailable, planned], {});
    expect(r.score).toBe(0);
    expect(r.band).toBe('Foundations');
    expect(r.tracks.every((t) => Number.isFinite(t.score))).toBe(true);
  });

  it('averages over live tracks only and reports coverage', () => {
    const progress: ProgressMap = {
      'databases/a': {
        widgetUsed: true,
        completedAt: 'x',
        updatedAt: 'x',
        quiz: { q1: rec(true), q2: rec(true) },
      },
      'databases/b': {
        widgetUsed: true,
        completedAt: 'x',
        updatedAt: 'x',
        quiz: { q1: rec(true), q2: rec(true) },
      },
    };
    const r = computePrs([db, emptyAvailable, planned], progress);
    expect(r.score).toBe(100);
    expect(r.liveCount).toBe(1);
    expect(r.coverageLabel).toBe('1 of 3 tracks live');
    expect(r.band).toBe('Production-Ready');
  });

  it('weights completion by tier (beginner 1, production 3)', () => {
    const progress: ProgressMap = {
      'databases/a': { widgetUsed: true, completedAt: 'x', updatedAt: 'x', quiz: {} },
    };
    const s = trackScore(db, progress);
    expect(s.completion).toBeCloseTo(0.25);
    expect(s.score).toBe(15); // 100 * 0.6 * 0.25
  });

  it('suggests the weakest incomplete lessons as focus areas', () => {
    const progress: ProgressMap = {
      'databases/a': { widgetUsed: true, updatedAt: 'x', quiz: { q1: rec(true), q2: rec(true) } },
    };
    const r = computePrs([db], progress, ['databases/a', 'databases/b']);
    expect(r.focusAreas.map((f) => f.ref)).toEqual(['databases/b', 'databases/a']);
  });

  it('maps bands at the boundaries', () => {
    expect([0, 24, 25, 49, 50, 74, 75, 100].map(prsBand)).toEqual([
      'Foundations',
      'Foundations',
      'Practitioner',
      'Practitioner',
      'Operator',
      'Operator',
      'Production-Ready',
      'Production-Ready',
    ]);
  });
});
