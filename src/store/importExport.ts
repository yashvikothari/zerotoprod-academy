import { localDate } from '../domain/date';
import { streakFromDates } from '../domain/streak';
import { migrate, MigrationError } from './migrations';
import {
  PERSIST_VERSION,
  persistedStateSchema,
  type Bookmark,
  type PersistedState,
} from './persistSchema';

export const APP_MARKER = 'zerotoprod-academy';
export const MAX_IMPORT_BYTES = 1024 * 1024;

export interface ExportFile {
  app: typeof APP_MARKER;
  version: number;
  exportedAt: string;
  state: PersistedState;
}

export function buildExport(state: PersistedState, now: Date = new Date()): ExportFile {
  return { app: APP_MARKER, version: PERSIST_VERSION, exportedAt: now.toISOString(), state };
}

export function exportFileName(now: Date = new Date()): string {
  return `zerotoprod-progress-${localDate(now)}.json`;
}

export interface KnownIds {
  lessonRefs: Set<string>;
  termIds: Set<string>;
  toolIds: Set<string>;
}

export interface ImportSummary {
  lessonsCompleted: number;
  xp: number;
  bookmarks: number;
  dropped: number;
}

export type ImportResult =
  { ok: true; state: PersistedState; summary: ImportSummary } | { ok: false; error: string };

/** Validates an untrusted import file. Never mutates app state. */
export function parseImport(text: string, byteSize: number, known: KnownIds): ImportResult {
  if (byteSize > MAX_IMPORT_BYTES) {
    return {
      ok: false,
      error: `File is too large (${Math.ceil(byteSize / 1024)} KB). The limit is 1024 KB.`,
    };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' };
  }
  if (typeof raw !== 'object' || raw === null || (raw as { app?: unknown }).app !== APP_MARKER) {
    return { ok: false, error: 'This is not a ZeroToProd Academy progress file.' };
  }
  const file = raw as { version?: unknown; state?: unknown };
  if (typeof file.version !== 'number')
    return { ok: false, error: 'The file has no data version.' };
  let migrated: unknown;
  try {
    migrated = migrate(file.state, file.version);
  } catch (e) {
    return {
      ok: false,
      error: e instanceof MigrationError ? e.message : 'The file could not be upgraded.',
    };
  }
  const parsed = persistedStateSchema.safeParse(migrated);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.join('.') || 'file';
    return {
      ok: false,
      error: `The file failed validation at "${where}": ${issue?.message ?? 'invalid data'}.`,
    };
  }
  const { state, dropped } = dropUnknown(parsed.data, known);
  return {
    ok: true,
    state,
    summary: {
      lessonsCompleted: Object.values(state.lessons).filter((l) => l.completedAt).length,
      xp: state.xp.total,
      bookmarks: state.bookmarks.length,
      dropped,
    },
  };
}

function dropUnknown(
  state: PersistedState,
  known: KnownIds,
): { state: PersistedState; dropped: number } {
  let dropped = 0;
  const lessons: PersistedState['lessons'] = {};
  for (const [ref, p] of Object.entries(state.lessons)) {
    if (known.lessonRefs.has(ref)) lessons[ref] = p;
    else dropped++;
  }
  const bookmarks = state.bookmarks.filter((b) => {
    const ok =
      (b.kind === 'lesson' && known.lessonRefs.has(b.id)) ||
      (b.kind === 'term' && known.termIds.has(b.id)) ||
      (b.kind === 'tool' && known.toolIds.has(b.id));
    if (!ok) dropped++;
    return ok;
  });
  const toolState: PersistedState['toolState'] = {};
  for (const [id, v] of Object.entries(state.toolState)) {
    if (known.toolIds.has(id)) toolState[id] = v;
    else dropped++;
  }
  return { state: { ...state, lessons, bookmarks, toolState }, dropped };
}

/** Merge rules from design 7.3. Local settings always win. */
export function mergeStates(local: PersistedState, incoming: PersistedState): PersistedState {
  const lessons: PersistedState['lessons'] = { ...local.lessons };
  for (const [ref, inc] of Object.entries(incoming.lessons)) {
    const cur = lessons[ref];
    if (!cur) {
      lessons[ref] = inc;
      continue;
    }
    const newer = inc.updatedAt > cur.updatedAt ? inc : cur;
    const completedAt = cur.completedAt ?? inc.completedAt;
    lessons[ref] = {
      ...newer,
      completedAt: newer.completedAt ?? completedAt,
      widgetUsed: cur.widgetUsed || inc.widgetUsed,
    };
  }

  const awarded = { ...local.xp.awarded, ...incoming.xp.awarded };
  const activeDates = [...new Set([...local.streak.activeDates, ...incoming.streak.activeDates])]
    .sort()
    .slice(-30);
  const lastActiveDate = activeDates[activeDates.length - 1];

  const seen = new Set<string>();
  const bookmarks: Bookmark[] = [];
  for (const b of [...local.bookmarks, ...incoming.bookmarks]) {
    const key = `${b.kind}:${b.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    bookmarks.push(b);
  }

  const current = streakFromDates(activeDates);
  return {
    lessons,
    xp: { total: Math.max(local.xp.total, incoming.xp.total), awarded },
    streak: {
      current,
      longest: Math.max(local.streak.longest, incoming.streak.longest, current),
      ...(lastActiveDate ? { lastActiveDate } : {}),
      activeDates,
    },
    bookmarks,
    toolState: { ...incoming.toolState, ...local.toolState },
    settings: local.settings,
    exam: {
      attempts: [...new Map([...local.exam.attempts, ...incoming.exam.attempts].map((a) => [a.id, a])).values()]
        .sort((a, b) => a.takenAt.localeCompare(b.takenAt))
        .slice(-50),
    },
    ...(local.lastVisited || incoming.lastVisited
      ? { lastVisited: local.lastVisited ?? incoming.lastVisited }
      : {}),
  };
}

export function downloadJson(fileName: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
