import type { LessonRef } from '../content/schema';

export interface QuestionRecord {
  attempts: number;
  hintsUsed: number;
  firstTryCorrect: boolean;
  correct: boolean;
}

export interface LessonProgress {
  widgetUsed: boolean;
  completedAt?: string;
  quiz: Record<string, QuestionRecord>;
  updatedAt: string;
}

export type ProgressMap = Partial<Record<LessonRef, LessonProgress>>;
