import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage } from '@/lib/kv';
import type { Settings } from '@/lib/types';

const DEFAULTS: Settings = {
  reminderEnabled: true,
  reminderIntervalSec: 600, // 10 min
  notifyOnStart: false,
  defaultCategory: 'other',
  unitSystem: 'metric',
  haptics: true,
  schemaVersion: 1,
};

interface SettingsStore extends Settings {
  update: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  reset: () => void;
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      update: (key, value) => set({ [key]: value } as Pick<Settings, typeof key>),
      reset: () => set({ ...DEFAULTS }),
    }),
    { name: 'tyl-settings', storage: persistStorage },
  ),
);
