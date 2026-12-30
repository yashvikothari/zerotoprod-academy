import type { LessonRef, Tier } from '../content/schema';

export const LESSON_COMPLETE_XP: Record<Tier, number> = {
  beginner: 100,
  intermediate: 150,
  production: 200,
};
export const WIDGET_FIRST_USE_XP = 10;
export const TOOL_FIRST_USE_XP = 10;

export function questionXp(hintsUsed: number): number {
  return Math.max(5, 20 - 5 * hintsUsed);
}

export const awardKey = {
  lessonComplete: (ref: LessonRef) => `lesson:${ref}:complete`,
  widget: (ref: LessonRef) => `lesson:${ref}:widget`,
  question: (ref: LessonRef, questionId: string) => `quiz:${ref}:${questionId}`,
  tool: (widgetId: string) => `tool:${widgetId}:first`,
};
