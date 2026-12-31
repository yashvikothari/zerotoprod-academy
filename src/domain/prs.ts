import {
  lessonRef,
  type LessonSummary,
  type Tier,
  type TrackDefinition,
  type TrackId,
} from '../content/schema';
import type { LessonProgress, ProgressMap, QuestionRecord } from './progressTypes';

export const TIER_WEIGHT: Record<Tier, number> = { beginner: 1, intermediate: 2, production: 3 };

export function questionMastery(q: QuestionRecord | undefined): number {
  if (!q || !q.firstTryCorrect) return 0;
  return Math.max(0.25, 1 - 0.25 * q.hintsUsed);
}

export function lessonAccuracy(summary: LessonSummary, p: LessonProgress | undefined): number {
  if (summary.questionCount === 0 || !p) return 0;
  const sum = Object.values(p.quiz).reduce((acc, q) => acc + questionMastery(q), 0);
  return Math.min(1, sum / summary.questionCount);
}

/** A track counts toward the PRS when it is available and has at least one lesson. */
export function isLive(t: TrackDefinition): t is Extract<TrackDefinition, { status: 'available' }> {
  return t.status === 'available' && t.lessonIndex.length > 0;
}

export interface TrackScore {
  trackId: TrackId;
  live: boolean;
  completion: number;
  accuracy: number;
  score: number;
  completedLessons: number;
  totalLessons: number;
}

export function trackScore(track: TrackDefinition, progress: ProgressMap): TrackScore {
  if (!isLive(track)) {
    return {
      trackId: track.id,
      live: false,
      completion: 0,
      accuracy: 0,
      score: 0,
      completedLessons: 0,
      totalLessons: track.status === 'planned' ? track.outline.length : 0,
    };
  }
  let wDone = 0;
  let wAll = 0;
  let qSum = 0;
  let qAll = 0;
  let done = 0;
  for (const l of track.lessonIndex) {
    const p = progress[lessonRef(track.id, l.id)];
    const w = TIER_WEIGHT[l.tier];
    wAll += w;
    if (p?.completedAt) {
      wDone += w;
      done++;
    }
    qAll += l.questionCount;
    if (p) qSum += Object.values(p.quiz).reduce((a, q) => a + questionMastery(q), 0);
  }
  const completion = wAll ? wDone / wAll : 0;
  const accuracy = qAll ? Math.min(1, qSum / qAll) : 0;
  return {
    trackId: track.id,
    live: true,
    completion,
    accuracy,
    score: Math.round(100 * (0.6 * completion + 0.4 * accuracy)),
    completedLessons: done,
    totalLessons: track.lessonIndex.length,
  };
}

export type PrsBand = 'Foundations' | 'Practitioner' | 'Operator' | 'Production-Ready';

export function prsBand(score: number): PrsBand {
  if (score >= 75) return 'Production-Ready';
  if (score >= 50) return 'Operator';
  if (score >= 25) return 'Practitioner';
  return 'Foundations';
}

export interface FocusArea {
  ref: string;
  title: string;
  trackId: TrackId;
  score: number;
}

export interface PrsResult {
  score: number;
  band: PrsBand;
  tracks: TrackScore[];
  liveCount: number;
  totalTracks: number;
  coverageLabel: string;
  focusAreas: FocusArea[];
}

export function computePrs(
  tracks: TrackDefinition[],
  progress: ProgressMap,
  pathOrder: string[] = [],
): PrsResult {
  const scores = tracks.map((t) => trackScore(t, progress));
  const live = scores.filter((s) => s.live);
  const score = live.length ? Math.round(live.reduce((a, s) => a + s.score, 0) / live.length) : 0;

  const candidates: (FocusArea & { order: number })[] = [];
  for (const t of tracks) {
    if (!isLive(t)) continue;
    for (const l of t.lessonIndex) {
      const ref = lessonRef(t.id, l.id);
      const p = progress[ref];
      if (p?.completedAt) continue;
      const lessonScore = Math.round(100 * lessonAccuracy(l, p));
      const idx = pathOrder.indexOf(ref);
      candidates.push({
        ref,
        title: l.title,
        trackId: t.id,
        score: lessonScore,
        order: idx === -1 ? Number.MAX_SAFE_INTEGER : idx,
      });
    }
  }
  candidates.sort((a, b) => a.score - b.score || a.order - b.order);

  return {
    score,
    band: prsBand(score),
    tracks: scores,
    liveCount: live.length,
    totalTracks: tracks.length,
    coverageLabel: `${live.length} of ${tracks.length} tracks live`,
    focusAreas: candidates.slice(0, 3).map(({ order: _order, ...rest }) => rest),
  };
}
