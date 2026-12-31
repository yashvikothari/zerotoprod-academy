import { PERSIST_VERSION } from './persistSchema';

/**
 * Migration chain. Each entry upgrades state from version `n` to `n + 1`.
 * Add `2: (s) => ...` when PERSIST_VERSION becomes 2, and so on.
 */
const MIGRATIONS: Record<number, (state: unknown) => unknown> = {
  // 0 -> 1: version 0 never shipped; it is listed so the chain shape is exercised by tests.
  0: (state) => state,
  // 1 -> 2: stage ladder navigation, lesson view toggle and exam results.
  1: (state) => {
    if (typeof state !== 'object' || state === null) return state;
    const s = state as Record<string, unknown>;
    const settings = (typeof s.settings === 'object' && s.settings !== null ? s.settings : {}) as Record<string, unknown>;
    return {
      ...s,
      settings: { navMode: 'stages', lessonView: 'mental', ...settings },
      exam: s.exam ?? { attempts: [] },
    };
  },
};

export class MigrationError extends Error {}

export function migrate(state: unknown, fromVersion: number): unknown {
  if (!Number.isInteger(fromVersion) || fromVersion < 0) {
    throw new MigrationError(`Unknown data version: ${String(fromVersion)}`);
  }
  if (fromVersion > PERSIST_VERSION) {
    throw new MigrationError(
      `This data was saved by a newer version of the app (v${fromVersion}). Update the app and try again.`,
    );
  }
  let s = state;
  for (let v = fromVersion; v < PERSIST_VERSION; v++) {
    const step = MIGRATIONS[v];
    if (!step) throw new MigrationError(`No migration from version ${v}`);
    s = step(s);
  }
  return s;
}
