import type { LessonRef, LessonSummary, PathEntry, TrackDefinition } from '../content/schema';
import { lessonRef } from '../content/schema';
import type { ProgressMap } from './progressTypes';

export type NextLesson =
  | { kind: 'lesson'; ref: LessonRef; lesson: LessonSummary; position: number; total: number }
  | { kind: 'all-done'; total: number };

export function availableLessonMap(tracks: TrackDefinition[]): Map<string, LessonSummary> {
  const map = new Map<string, LessonSummary>();
  for (const t of tracks) {
    if (t.status !== 'available') continue;
    for (const l of t.lessonIndex) map.set(lessonRef(t.id, l.id), l);
  }
  return map;
}

export function nextLesson(
  path: PathEntry[],
  tracks: TrackDefinition[],
  progress: ProgressMap,
): NextLesson {
  const lessons = availableLessonMap(tracks);
  const refs = path.flatMap((e) => ('ref' in e && lessons.has(e.ref) ? [e.ref] : []));
  for (let i = 0; i < refs.length; i++) {
    const ref = refs[i] as LessonRef;
    if (!progress[ref]?.completedAt) {
      return {
        kind: 'lesson',
        ref,
        lesson: lessons.get(ref) as LessonSummary,
        position: i + 1,
        total: refs.length,
      };
    }
  }
  return { kind: 'all-done', total: refs.length };
}
