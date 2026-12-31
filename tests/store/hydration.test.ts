import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initialPersistedState } from '../../src/store/persistSchema';

async function freshStore() {
  vi.resetModules();
  const store = await import('../../src/store');
  const runtime = await import('../../src/store/runtime');
  return { useAppStore: store.useAppStore, runtime: runtime.useRuntimeStore };
}

const backupKeys = () =>
  Object.keys(window.localStorage).filter((k) => k.startsWith('ztp-academy:backup-'));

describe('hydration and recovery', () => {
  beforeEach(() => window.localStorage.clear());

  it('loads valid saved progress', async () => {
    const state = { ...initialPersistedState(), xp: { total: 42, awarded: { k: true } } };
    window.localStorage.setItem('ztp-academy', JSON.stringify({ state, version: 1 }));
    const { useAppStore } = await freshStore();
    expect(useAppStore.getState().xp.total).toBe(42);
  });

  it('backs up unparseable JSON and starts fresh', async () => {
    window.localStorage.setItem('ztp-academy', '{not json');
    const { useAppStore, runtime } = await freshStore();
    expect(useAppStore.getState().xp.total).toBe(0);
    expect(backupKeys()).toHaveLength(1);
    expect(window.localStorage.getItem(backupKeys()[0]!)).toBe('{not json');
    expect(runtime.getState().corruptBackupKey).toBe(backupKeys()[0]);
  });

  it('backs up data that fails schema validation', async () => {
    window.localStorage.setItem(
      'ztp-academy',
      JSON.stringify({ state: { lessons: 5 }, version: 1 }),
    );
    const { useAppStore, runtime } = await freshStore();
    expect(useAppStore.getState().lessons).toEqual({});
    expect(runtime.getState().corruptBackupKey).not.toBeNull();
  });

  it('backs up data from a newer app version instead of guessing', async () => {
    window.localStorage.setItem(
      'ztp-academy',
      JSON.stringify({ state: initialPersistedState(), version: 99 }),
    );
    const { runtime } = await freshStore();
    expect(runtime.getState().corruptBackupKey).not.toBeNull();
  });
});
