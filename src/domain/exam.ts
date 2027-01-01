import { TRACK_IDS, type LessonRef, type TrackId } from '../content/schema';
import type { ExamQuestion } from '../content/exam';

export type Axes = Record<TrackId, number>;

export interface ExamResult {
  axes: Axes;
  overall: number;
  correct: Record<string, boolean>;
}

/** Per-track percentage correct (each track is one radar axis) and the plain average of the six. */
export function scoreExam(questions: ExamQuestion[], answers: Record<string, string | undefined>): ExamResult {
  const correct: Record<string, boolean> = {};
  const axes = {} as Axes;
  for (const t of TRACK_IDS) {
    const qs = questions.filter((q) => q.trackId === t);
    let right = 0;
    for (const q of qs) {
      correct[q.id] = answers[q.id] === q.correct;
      if (correct[q.id]) right++;
    }
    axes[t] = qs.length ? Math.round((right / qs.length) * 100) : 0;
  }
  const overall = Math.round(TRACK_IDS.reduce((s, t) => s + axes[t], 0) / TRACK_IDS.length);
  return { axes, overall, correct };
}

export interface Verdict {
  label: string;
  summary: string;
  tone: 'success' | 'accent' | 'warning' | 'danger';
}

/** The readiness verdict. A single weak axis caps the verdict, because production fails at its weakest point. */
export function verdict(axes: Axes, overall: number): Verdict {
  const weakest = Math.min(...TRACK_IDS.map((t) => axes[t]));
  if (overall >= 85 && weakest >= 67)
    return { label: 'Production-ready', summary: 'You can carry a pager for ShopStack. Keep the edge with the mini-labs.', tone: 'success' };
  if (overall >= 65 && weakest >= 33)
    return { label: 'Nearly there: on call with a buddy', summary: 'Solid in most areas. Close the weak axes below before going on call alone.', tone: 'accent' };
  if (overall >= 40)
    return { label: 'Building foundations', summary: 'Several areas need work. Follow the study plan in order, stage by stage.', tone: 'warning' };
  return { label: 'Start from Stage 1', summary: 'Begin at the bottom of the ladder. Every stage builds on the one before.', tone: 'danger' };
}

export interface StudyItem {
  trackId: TrackId;
  score: number;
  lessons: LessonRef[];
  labs: string[];
}

/** Weak tracks (below 70%), weakest first, with the lessons and labs behind each missed question. */
export function studyPlan(questions: ExamQuestion[], result: ExamResult): StudyItem[] {
  return TRACK_IDS.filter((t) => result.axes[t] < 70)
    .sort((a, b) => result.axes[a] - result.axes[b])
    .map((t) => {
      const missed = questions.filter((q) => q.trackId === t && !result.correct[q.id]);
      return {
        trackId: t,
        score: result.axes[t],
        lessons: [...new Set(missed.map((q) => q.study))],
        labs: [...new Set(missed.flatMap((q) => (q.labId ? [q.labId] : [])))],
      };
    });
}

/** Points of a regular polygon radar chart, starting at 12 o'clock and going clockwise. */
export function radarPoints(values: number[], radius: number, cx: number, cy: number): [number, number][] {
  return values.map((v, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / values.length;
    const r = (Math.max(0, Math.min(100, v)) / 100) * radius;
    return [Math.round((cx + r * Math.cos(angle)) * 10) / 10, Math.round((cy + r * Math.sin(angle)) * 10) / 10];
  });
}

export const EXAM_XP = 100;
