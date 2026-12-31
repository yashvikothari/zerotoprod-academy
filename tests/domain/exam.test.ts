import { describe, expect, it } from 'vitest';
import { EXAM_QUESTIONS } from '../../src/content/exam';
import { TRACK_IDS } from '../../src/content/schema';
import { radarPoints, scoreExam, studyPlan, verdict } from '../../src/domain/exam';

const allRight = Object.fromEntries(EXAM_QUESTIONS.map((q) => [q.id, q.correct]));
const allWrong = Object.fromEntries(EXAM_QUESTIONS.map((q) => [q.id, 'zz']));

describe('readiness exam scoring', () => {
  it('scores each track as one radar axis and averages them', () => {
    const r = scoreExam(EXAM_QUESTIONS, allRight);
    for (const t of TRACK_IDS) expect(r.axes[t]).toBe(100);
    expect(r.overall).toBe(100);
    expect(scoreExam(EXAM_QUESTIONS, {}).overall).toBe(0);
  });

  it('scores a single wrong track correctly', () => {
    const answers = { ...allRight };
    for (const q of EXAM_QUESTIONS.filter((x) => x.trackId === 'sre')) answers[q.id] = 'zz';
    const r = scoreExam(EXAM_QUESTIONS, answers);
    expect(r.axes.sre).toBe(0);
    expect(r.axes.databases).toBe(100);
    expect(r.overall).toBe(83);
  });

  it('caps the verdict at the weakest axis', () => {
    const strong = scoreExam(EXAM_QUESTIONS, allRight);
    expect(verdict(strong.axes, strong.overall).label).toBe('Production-ready');
    const answers = { ...allRight };
    for (const q of EXAM_QUESTIONS.filter((x) => x.trackId === 'sre')) answers[q.id] = 'zz';
    const oneHole = scoreExam(EXAM_QUESTIONS, answers);
    expect(verdict(oneHole.axes, oneHole.overall).label).not.toBe('Production-ready');
    const weak = scoreExam(EXAM_QUESTIONS, allWrong);
    expect(verdict(weak.axes, weak.overall).label).toBe('Start from Stage 1');
  });

  it('builds a study plan of weak tracks, weakest first, with lessons and labs', () => {
    const answers = { ...allRight };
    for (const q of EXAM_QUESTIONS.filter((x) => x.trackId === 'sre')) answers[q.id] = 'zz';
    answers['db-lock-storm'] = 'zz';
    answers['db-seq-scan'] = 'zz';
    const r = scoreExam(EXAM_QUESTIONS, answers);
    const plan = studyPlan(EXAM_QUESTIONS, r);
    expect(plan.map((p) => p.trackId)).toEqual(['sre', 'databases']);
    expect(plan[0]!.lessons).toContain('sre/incident-command');
    expect(plan[0]!.labs).toEqual(['lab-e-control-plane']);
    expect(plan[1]!.labs).toEqual(['lab-a-lock-storm']);
    expect(studyPlan(EXAM_QUESTIONS, scoreExam(EXAM_QUESTIONS, allRight))).toEqual([]);
  });

  it('places radar points clockwise from 12 o’clock', () => {
    const pts = radarPoints([100, 100, 100, 100, 100, 100], 100, 0, 0);
    expect(pts[0]).toEqual([0, -100]);
    expect(pts[3]![1]).toBeCloseTo(100);
    expect(radarPoints([0, 0, 0, 0, 0, 0], 100, 5, 5)[2]).toEqual([5, 5]);
  });
});
