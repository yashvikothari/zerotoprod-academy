import { create } from 'zustand';

/** Non-persisted flags about storage health, shown as banners. */
interface RuntimeState {
  storageUnavailable: boolean;
  corruptBackupKey: string | null;
  setStorageUnavailable: (v: boolean) => void;
  setCorruptBackupKey: (key: string | null) => void;
}

export const useRuntimeStore = create<RuntimeState>()((set) => ({
  storageUnavailable: false,
  corruptBackupKey: null,
  setStorageUnavailable: (v) => set({ storageUnavailable: v }),
  setCorruptBackupKey: (key) => set({ corruptBackupKey: key }),
}));
