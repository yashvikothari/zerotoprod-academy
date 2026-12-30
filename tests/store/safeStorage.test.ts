import { beforeEach, describe, expect, it } from 'vitest';
import { createSafeStringStorage } from '../../src/store/safeStorage';
import { useRuntimeStore } from '../../src/store/runtime';

describe('safe storage', () => {
  beforeEach(() => useRuntimeStore.setState({ storageUnavailable: false, corruptBackupKey: null }));

  it('falls back to memory when storage throws on access', () => {
    const s = createSafeStringStorage(() => {
      throw new Error('SecurityError');
    });
    expect(useRuntimeStore.getState().storageUnavailable).toBe(true);
    s.setItem('a', '1');
    expect(s.getItem('a')).toBe('1');
  });

  it('keeps working in memory when the quota is exceeded', () => {
    let full = false;
    const backend = {
      store: new Map<string, string>(),
      getItem(k: string) {
        return this.store.get(k) ?? null;
      },
      setItem(k: string, v: string) {
        if (full) throw new Error('QuotaExceededError');
        this.store.set(k, v);
      },
      removeItem(k: string) {
        this.store.delete(k);
      },
    } as unknown as Storage;
    const s = createSafeStringStorage(() => backend);
    expect(useRuntimeStore.getState().storageUnavailable).toBe(false);
    full = true;
    s.setItem('a', 'new');
    expect(useRuntimeStore.getState().storageUnavailable).toBe(true);
    expect(s.getItem('a')).toBe('new');
  });
});
