import { TRACKS } from '../../content/registry';
import { LAB_SUMMARIES, type LabSummary } from '../../content/labs/summaries';
import { PATH_REFS } from '../../content/path';
import { STAGES, type StageMeta } from '../../content/stages';
import type { LessonRef, LessonSummary, StageNumber, SymptomId } from '../../content/schema';
import { availableLessonMap } from '../../domain/nextLesson';
import type { ProgressMap } from '../../domain/progressTypes';

export interface StageLesson {
  ref: LessonRef;
  lesson: LessonSummary;
}

export interface StageGroup {
  meta: StageMeta;
  lessons: StageLesson[];
  labs: LabSummary[];
}

/** Lessons in Start from Zero order, grouped by stage, plus the mini-labs of each stage. */
export function stageGroups(): StageGroup[] {
  const lessons = availableLessonMap(TRACKS);
  return STAGES.map((meta) => ({
    meta,
    lessons: PATH_REFS.flatMap((ref) => {
      const lesson = lessons.get(ref);
      return lesson && lesson.stage === meta.stage ? [{ ref: ref as LessonRef, lesson }] : [];
    }),
    labs: LAB_SUMMARIES.filter((l) => l.stage === meta.stage),
  }));
}

export function labDone(awarded: Record<string, true>, labId: string): boolean {
  return !!awarded[`lab:${labId}`];
}

/** The learner's stage: the stage of the first unfinished lesson on the path, or 6 when all are done. */
export function currentStage(progress: ProgressMap): StageNumber {
  for (const g of stageGroups()) {
    if (g.lessons.some((l) => !progress[l.ref]?.completedAt)) return g.meta.stage;
  }
  return 6;
}

export function stageCompletion(group: StageGroup, progress: ProgressMap, awarded: Record<string, true>) {
  const total = group.lessons.length + group.labs.length;
  const done =
    group.lessons.filter((l) => progress[l.ref]?.completedAt).length +
    group.labs.filter((l) => labDone(awarded, l.id)).length;
  return { done, total };
}

export interface SymptomHit {
  kind: 'lesson' | 'lab';
  id: string;
  title: string;
  href: string;
  stage: StageNumber;
  meta: string;
}

/** Lessons and labs that help with a symptom, in stage order. */
export function symptomHits(symptom: SymptomId): SymptomHit[] {
  const hits: SymptomHit[] = [];
  for (const g of stageGroups()) {
    for (const { ref, lesson } of g.lessons) {
      if (!lesson.symptoms.includes(symptom)) continue;
      const track = TRACKS.find((t) => t.id === lesson.trackId);
      hits.push({ kind: 'lesson', id: ref, title: lesson.title, href: `/tracks/${ref}`, stage: lesson.stage, meta: track?.shortTitle ?? '' });
    }
    for (const lab of g.labs) {
      if (!lab.symptoms.includes(symptom)) continue;
      hits.push({ kind: 'lab', id: lab.id, title: `Lab ${lab.letter}: ${lab.title}`, href: `/labs/${lab.id}`, stage: lab.stage, meta: 'Mini-lab' });
    }
  }
  return hits;
}
