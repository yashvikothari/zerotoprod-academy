import { describe, expect, it } from 'vitest';
import {
  buildExport,
  exportFileName,
  mergeStates,
  parseImport,
  type KnownIds,
} from '../../src/store/importExport';
import { migrate, MigrationError } from '../../src/store/migrations';
import { initialPersistedState, type PersistedState } from '../../src/store/persistSchema';

const known: KnownIds = {
  lessonRefs: new Set(['databases/indexes-query-plans']),
  termIds: new Set(['seq-scan']),
  toolIds: new Set(['query-plan-analyzer']),
};

const sample = (): PersistedState => ({
  ...initialPersistedState(),
  lessons: {
    'databases/indexes-query-plans': {
      widgetUsed: true,
      completedAt: '2026-05-01T10:00:00.000Z',
      quiz: { q1: { attempts: 1, hintsUsed: 0, firstTryCorrect: true, correct: true } },
      updatedAt: '2026-05-01T10:00:00.000Z',
    },
  },
  xp: { total: 180, awarded: { a: true } },
  bookmarks: [{ kind: 'term', id: 'seq-scan', addedAt: '2026-05-01T10:00:00.000Z' }],
});

const asFile = (data: unknown) => {
  const text = JSON.stringify(data);
  return [text, text.length] as const;
};

describe('export', () => {
  it('names the file by local date and wraps state with metadata', () => {
    expect(exportFileName(new Date(2026, 4, 3))).toBe('zerotoprod-progress-2026-05-03.json');
    const e = buildExport(sample(), new Date('2026-05-03T00:00:00Z'));
    expect(e).toMatchObject({
      app: 'zerotoprod-academy',
      version: 2,
      exportedAt: '2026-05-03T00:00:00.000Z',
    });
  });
});

describe('import validation', () => {
  it('round-trips an export', () => {
    const r = parseImport(...asFile(buildExport(sample())), known);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary).toEqual({ lessonsCompleted: 1, xp: 180, bookmarks: 1, dropped: 0 });
  });

  it('rejects files over 1 MB', () => {
    const r = parseImport('{}', 1024 * 1024 + 1, known);
    expect(r).toMatchObject({ ok: false });
    if (!r.ok) expect(r.error).toMatch(/too large/);
  });

  it('rejects invalid JSON', () => {
    const r = parseImport('{oops', 5, known);
    expect(!r.ok && r.error).toMatch(/not valid JSON/);
  });

  it('rejects files from another app', () => {
    const r = parseImport(...asFile({ app: 'something-else', version: 1, state: {} }), known);
    expect(!r.ok && r.error).toMatch(/not a ZeroToProd Academy/);
  });

  it('rejects newer versions', () => {
    const r = parseImport(...asFile({ ...buildExport(sample()), version: 7 }), known);
    expect(!r.ok && r.error).toMatch(/newer version/);
  });

  it('rejects schema violations with the failing path', () => {
    const bad = buildExport(sample()) as unknown as { state: { xp: { total: unknown } } };
    bad.state.xp.total = -5;
    const r = parseImport(...asFile(bad), known);
    expect(!r.ok && r.error).toMatch(/xp\.total/);
  });

  it('drops unknown lessons, bookmarks and tools and counts them', () => {
    const s = sample();
    s.lessons['databases/does-not-exist'] = { widgetUsed: false, quiz: {}, updatedAt: 'x' };
    s.bookmarks.push({ kind: 'tool', id: 'nope', addedAt: 'x' });
    s.toolState = { nope: {}, 'query-plan-analyzer': { a: 1 } };
    const r = parseImport(...asFile(buildExport(s)), known);
    expect(r.ok && r.summary.dropped).toBe(3);
    if (r.ok) expect(Object.keys(r.state.toolState)).toEqual(['query-plan-analyzer']);
  });
});

describe('exam results', () => {
  const attempt = (id: string, overall: number) => ({
    id,
    takenAt: '2026-05-02T10:00:00.000Z',
    answers: { 'db-lock-storm': true },
    axes: { databases: 100, devops: 67, 'cloud-ops': 33, devsecops: 0, 'cloud-security': 50, sre: 100 },
    overall,
  });

  it('ride along in export and import', () => {
    const state = { ...sample(), exam: { attempts: [attempt('exam-1', 58)] } };
    const r = parseImport(...asFile(buildExport(state)), known);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.state.exam.attempts).toEqual([attempt('exam-1', 58)]);
  });

  it('merge as a union by attempt id', () => {
    const local = { ...sample(), exam: { attempts: [attempt('exam-1', 58)] } };
    const incoming = { ...sample(), exam: { attempts: [attempt('exam-1', 58), attempt('exam-2', 70)] } };
    expect(mergeStates(local, incoming).exam.attempts.map((a) => a.id)).toEqual(['exam-1', 'exam-2']);
  });
});

describe('merge', () => {
  it('keeps the union and the higher XP, and local settings win', () => {
    const local: PersistedState = {
      ...initialPersistedState(),
      xp: { total: 50, awarded: { b: true } },
      bookmarks: [{ kind: 'term', id: 'seq-scan', addedAt: 'y' }],
      streak: { current: 1, longest: 4, lastActiveDate: '2026-05-02', activeDates: ['2026-05-02'] },
      settings: { ...initialPersistedState().settings, theme: 'light' },
    };
    const incoming = {
      ...sample(),
      streak: { current: 1, longest: 2, lastActiveDate: '2026-05-01', activeDates: ['2026-05-01'] },
    };
    const m = mergeStates(local, incoming);
    expect(m.xp.total).toBe(180);
    expect(Object.keys(m.xp.awarded).sort()).toEqual(['a', 'b']);
    expect(m.bookmarks).toHaveLength(1);
    expect(m.lessons['databases/indexes-query-plans']?.completedAt).toBeDefined();
    expect(m.settings.theme).toBe('light');
    expect(m.streak).toMatchObject({ current: 2, longest: 4, lastActiveDate: '2026-05-02' });
  });

  it('keeps the newer lesson record but never loses a completion', () => {
    const older = sample();
    const newer = sample();
    const lr = 'databases/indexes-query-plans';
    newer.lessons[lr] = { widgetUsed: false, quiz: {}, updatedAt: '2026-06-01T00:00:00.000Z' };
    const m = mergeStates(older, newer);
    expect(m.lessons[lr]?.updatedAt).toBe('2026-06-01T00:00:00.000Z');
    expect(m.lessons[lr]?.completedAt).toBe('2026-05-01T10:00:00.000Z');
    expect(m.lessons[lr]?.widgetUsed).toBe(true);
  });
});

describe('migrations', () => {
  it('passes current-version data through', () => {
    const s = sample();
    expect(migrate(s, 2)).toBe(s);
  });
  it('upgrades through the chain', () => {
    expect(migrate({ x: 1 }, 0)).toEqual({
      x: 1,
      settings: { navMode: 'stages', lessonView: 'mental' },
      exam: { attempts: [] },
    });
  });
  it('upgrades a version 1 save without losing settings', () => {
    const v1 = { lessons: {}, settings: { theme: 'light', seenWelcome: true } };
    expect(migrate(v1, 1)).toEqual({
      lessons: {},
      settings: { navMode: 'stages', lessonView: 'mental', theme: 'light', seenWelcome: true },
      exam: { attempts: [] },
    });
  });
  it('rejects unknown and future versions', () => {
    expect(() => migrate({}, -1)).toThrow(MigrationError);
    expect(() => migrate({}, 3)).toThrow(/newer version/);
  });
});
