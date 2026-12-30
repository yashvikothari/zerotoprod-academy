import type { PersistStorage, StorageValue } from 'zustand/middleware';
import { useRuntimeStore } from './runtime';

/**
 * localStorage wrapper that never throws. Falls back to memory when storage is
 * unavailable (private mode, blocked) or full, and raises a runtime flag for the UI.
 */
export function createSafeStringStorage(
  getBackend: () => Storage | undefined = () => globalThis.localStorage,
) {
  const memory = new Map<string, string>();
  let backend: Storage | undefined;
  try {
    backend = getBackend();
    if (backend) {
      const probe = '__ztp_probe__';
      backend.setItem(probe, '1');
      backend.removeItem(probe);
    }
  } catch {
    backend = undefined;
  }
  if (!backend) useRuntimeStore.getState().setStorageUnavailable(true);

  return {
    getItem(key: string): string | null {
      // Writes always land in memory first, so memory holds the newest value for this session.
      if (memory.has(key)) return memory.get(key) ?? null;
      if (backend) {
        try {
          return backend.getItem(key);
        } catch {
          /* fall through to memory */
        }
      }
      return null;
    },
    setItem(key: string, value: string): void {
      memory.set(key, value);
      if (!backend) return;
      try {
        backend.setItem(key, value);
      } catch {
        useRuntimeStore.getState().setStorageUnavailable(true);
      }
    },
    removeItem(key: string): void {
      memory.delete(key);
      try {
        backend?.removeItem(key);
      } catch {
        /* ignore */
      }
    },
  };
}

export type SafeStringStorage = ReturnType<typeof createSafeStringStorage>;

/** JSON persist storage that backs up unparseable data instead of crashing. */
export function createPersistStorage<S>(strings: SafeStringStorage): PersistStorage<S> {
  return {
    getItem(name) {
      const raw = strings.getItem(name);
      if (raw === null) return null;
      try {
        const parsed = JSON.parse(raw) as StorageValue<S>;
        if (typeof parsed !== 'object' || parsed === null || !('state' in parsed))
          throw new Error('bad shape');
        return parsed;
      } catch {
        backupCorrupt(strings, name, raw);
        return null;
      }
    },
    setItem(name, value) {
      strings.setItem(name, JSON.stringify(value));
    },
    removeItem(name) {
      strings.removeItem(name);
    },
  };
}

export function backupCorrupt(strings: SafeStringStorage, name: string, raw: string): string {
  const key = `${name}:backup-${Date.now()}`;
  strings.setItem(key, raw);
  useRuntimeStore.getState().setCorruptBackupKey(key);
  return key;
}
