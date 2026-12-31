import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { LessonRef, Tier, TrackId } from '../content/schema';
import { localDate } from '../domain/date';
import { recordActivity } from '../domain/streak';
import {
  awardKey,
  LESSON_COMPLETE_XP,
  questionXp,
  TOOL_FIRST_USE_XP,
  WIDGET_FIRST_USE_XP,
} from '../domain/xp';
import type { LessonProgress } from '../domain/progressTypes';
import { migrate } from './migrations';
import {
  initialPersistedState,
  PERSIST_VERSION,
  persistedStateSchema,
  STORAGE_KEY,
  THEME_KEY,
  type Bookmark,
  type PersistedState,
  type Settings,
  type ExamAttempt,
} from './persistSchema';
import { backupCorrupt, createPersistStorage, createSafeStringStorage } from './safeStorage';
import { mergeStates } from './importExport';

export interface Actions {
  awardXp: (key: string, amount: number) => boolean;
  recordWidgetUse: (ref: LessonRef) => void;
  recordToolUse: (widgetId: string) => void;
  revealHint: (ref: LessonRef, questionId: string) => void;
  submitAnswer: (ref: LessonRef, questionId: string, correct: boolean) => void;
  completeLessonIfEligible: (ref: LessonRef, tier: Tier, questionIds: string[]) => boolean;
  toggleBookmark: (kind: Bookmark['kind'], id: string) => void;
  isBookmarked: (kind: Bookmark['kind'], id: string) => boolean;
  setTheme: (theme: Settings['theme']) => void;
  setReducedMotion: (v: Settings['reducedMotion']) => void;
  markWelcomeSeen: () => void;
  setLastSeenLiveTracks: (ids: TrackId[]) => void;
  setNavMode: (mode: Settings['navMode']) => void;
  setLessonView: (view: Settings['lessonView']) => void;
  recordExamAttempt: (attempt: ExamAttempt, xpAmount: number) => void;
  setToolState: (widgetId: string, value: unknown) => void;
  clearToolState: (widgetId: string) => void;
  setLastVisited: (ref: LessonRef) => void;
  replaceAll: (state: PersistedState) => void;
  mergeIn: (state: PersistedState) => void;
  resetAll: () => void;
}

export type AppState = PersistedState & Actions;

const nowIso = () => new Date().toISOString();

const emptyLesson = (): LessonProgress => ({ widgetUsed: false, quiz: {}, updatedAt: nowIso() });

export function pickPersisted(s: AppState | PersistedState): PersistedState {
  const out: PersistedState = {
    lessons: s.lessons,
    xp: s.xp,
    streak: s.streak,
    bookmarks: s.bookmarks,
    toolState: s.toolState,
    settings: s.settings,
    exam: s.exam,
  };
  if (s.lastVisited) out.lastVisited = s.lastVisited;
  return out;
}

const strings = createSafeStringStorage();

function mirrorTheme(theme: Settings['theme']) {
  strings.setItem(THEME_KEY, theme);
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => {
      const updateLesson = (ref: LessonRef, fn: (p: LessonProgress) => LessonProgress) =>
        set((s) => ({
          lessons: {
            ...s.lessons,
            [ref]: { ...fn(s.lessons[ref] ?? emptyLesson()), updatedAt: nowIso() },
          },
        }));

      return {
        ...initialPersistedState(),

        awardXp: (key, amount) => {
          if (get().xp.awarded[key]) return false;
          set((s) => ({
            xp: { total: s.xp.total + amount, awarded: { ...s.xp.awarded, [key]: true } },
            streak: recordActivity(s.streak, localDate()),
          }));
          return true;
        },

        recordWidgetUse: (ref) => {
          if (!get().lessons[ref]?.widgetUsed)
            updateLesson(ref, (p) => ({ ...p, widgetUsed: true }));
          get().awardXp(awardKey.widget(ref), WIDGET_FIRST_USE_XP);
        },

        recordToolUse: (widgetId) => {
          get().awardXp(awardKey.tool(widgetId), TOOL_FIRST_USE_XP);
        },

        revealHint: (ref, questionId) =>
          updateLesson(ref, (p) => {
            const q = p.quiz[questionId] ?? {
              attempts: 0,
              hintsUsed: 0,
              firstTryCorrect: false,
              correct: false,
            };
            if (q.correct || q.hintsUsed >= 3) return p;
            return {
              ...p,
              quiz: { ...p.quiz, [questionId]: { ...q, hintsUsed: q.hintsUsed + 1 } },
            };
          }),

        submitAnswer: (ref, questionId, correct) => {
          const before = get().lessons[ref]?.quiz[questionId];
          if (before?.correct) return;
          const attempts = (before?.attempts ?? 0) + 1;
          const hintsUsed = before?.hintsUsed ?? 0;
          const firstTryCorrect = attempts === 1 && correct;
          updateLesson(ref, (p) => ({
            ...p,
            quiz: { ...p.quiz, [questionId]: { attempts, hintsUsed, firstTryCorrect, correct } },
          }));
          if (firstTryCorrect)
            get().awardXp(awardKey.question(ref, questionId), questionXp(hintsUsed));
        },

        completeLessonIfEligible: (ref, tier, questionIds) => {
          const p = get().lessons[ref];
          if (!p || p.completedAt || !p.widgetUsed) return false;
          if (questionIds.length === 0 || !questionIds.every((id) => p.quiz[id]?.correct))
            return false;
          updateLesson(ref, (cur) => ({ ...cur, completedAt: nowIso() }));
          get().awardXp(awardKey.lessonComplete(ref), LESSON_COMPLETE_XP[tier]);
          return true;
        },

        toggleBookmark: (kind, id) =>
          set((s) => {
            const exists = s.bookmarks.some((b) => b.kind === kind && b.id === id);
            return {
              bookmarks: exists
                ? s.bookmarks.filter((b) => !(b.kind === kind && b.id === id))
                : [{ kind, id, addedAt: nowIso() }, ...s.bookmarks],
            };
          }),

        isBookmarked: (kind, id) => get().bookmarks.some((b) => b.kind === kind && b.id === id),

        setTheme: (theme) => {
          set((s) => ({ settings: { ...s.settings, theme } }));
          mirrorTheme(theme);
        },
        setReducedMotion: (reducedMotion) =>
          set((s) => ({ settings: { ...s.settings, reducedMotion } })),
        markWelcomeSeen: () => set((s) => ({ settings: { ...s.settings, seenWelcome: true } })),
        setLastSeenLiveTracks: (ids) =>
          set((s) => ({ settings: { ...s.settings, lastSeenLiveTrackIds: ids } })),

        setNavMode: (navMode) => set((s) => ({ settings: { ...s.settings, navMode } })),
        setLessonView: (lessonView) => set((s) => ({ settings: { ...s.settings, lessonView } })),
        recordExamAttempt: (attempt, xpAmount) => {
          set((s) => ({ exam: { attempts: [...s.exam.attempts, attempt].slice(-50) } }));
          get().awardXp('exam:first-attempt', xpAmount);
        },

        setToolState: (widgetId, value) =>
          set((s) => ({ toolState: { ...s.toolState, [widgetId]: value } })),
        clearToolState: (widgetId) =>
          set((s) => {
            const next = { ...s.toolState };
            delete next[widgetId];
            return { toolState: next };
          }),

        setLastVisited: (ref) => set({ lastVisited: ref }),

        replaceAll: (state) => {
          set({
            ...initialPersistedState(),
            ...state,
            lastVisited: state.lastVisited,
            settings: get().settings,
          });
        },
        mergeIn: (state) => set(mergeStates(pickPersisted(get()), state)),
        resetAll: () => {
          const theme = get().settings.theme;
          const fresh = initialPersistedState();
          set({
            ...fresh,
            lastVisited: undefined,
            settings: { ...fresh.settings, theme, seenWelcome: true },
          });
        },
      };
    },
    {
      name: STORAGE_KEY,
      version: PERSIST_VERSION,
      storage: createPersistStorage<PersistedState>(strings),
      partialize: (s) => pickPersisted(s),
      migrate: (persisted, version) => migrate(persisted, version) as PersistedState,
      merge: (persisted, current) => {
        if (persisted === undefined || persisted === null) return current;
        const parsed = persistedStateSchema.safeParse(persisted);
        if (!parsed.success) {
          const raw = strings.getItem(STORAGE_KEY);
          if (raw) backupCorrupt(strings, STORAGE_KEY, raw);
          return current;
        }
        return { ...current, ...parsed.data };
      },
      onRehydrateStorage: () => (state, error) => {
        if (error) {
          const raw = strings.getItem(STORAGE_KEY);
          if (raw) backupCorrupt(strings, STORAGE_KEY, raw);
        }
        if (state) mirrorTheme(state.settings.theme);
      },
    },
  ),
);

export const appStorage = strings;
