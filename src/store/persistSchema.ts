import { z } from 'zod';
import { TRACK_IDS } from '../content/schema';

export const PERSIST_VERSION = 1;
export const STORAGE_KEY = 'ztp-academy';
export const THEME_KEY = 'ztp-theme';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const questionRecordSchema = z.object({
  attempts: z.number().int().min(0),
  hintsUsed: z.number().int().min(0).max(3),
  firstTryCorrect: z.boolean(),
  correct: z.boolean(),
});

export const lessonProgressSchema = z.object({
  widgetUsed: z.boolean(),
  completedAt: z.string().optional(),
  quiz: z.record(z.string(), questionRecordSchema),
  updatedAt: z.string(),
});

export const bookmarkSchema = z.object({
  kind: z.enum(['lesson', 'term', 'tool']),
  id: z.string().min(1),
  addedAt: z.string(),
});

export const settingsSchema = z.object({
  theme: z.enum(['dark', 'light']),
  reducedMotion: z.enum(['system', 'on', 'off']),
  seenWelcome: z.boolean(),
  lastSeenLiveTrackIds: z.array(z.enum(TRACK_IDS)),
});

export const persistedStateSchema = z.object({
  lessons: z.record(z.string().regex(/^[a-z-]+\/[a-z0-9-]+$/), lessonProgressSchema),
  xp: z.object({ total: z.number().min(0), awarded: z.record(z.string(), z.literal(true)) }),
  streak: z.object({
    current: z.number().int().min(0),
    longest: z.number().int().min(0),
    lastActiveDate: isoDate.optional(),
    activeDates: z.array(isoDate).max(366),
  }),
  bookmarks: z.array(bookmarkSchema),
  toolState: z.record(z.string(), z.unknown()),
  settings: settingsSchema,
  lastVisited: z.string().optional(),
});

export type PersistedState = z.infer<typeof persistedStateSchema>;
export type Bookmark = z.infer<typeof bookmarkSchema>;
export type Settings = z.infer<typeof settingsSchema>;

export function initialPersistedState(): PersistedState {
  return {
    lessons: {},
    xp: { total: 0, awarded: {} },
    streak: { current: 0, longest: 0, activeDates: [] },
    bookmarks: [],
    toolState: {},
    settings: {
      theme: 'dark',
      reducedMotion: 'system',
      seenWelcome: false,
      lastSeenLiveTrackIds: [],
    },
  };
}
