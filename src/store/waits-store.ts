import { create } from 'zustand';

import * as DB from '@/db/database';
import type { Category, WaitEvent } from '@/lib/types';

interface WaitsStore {
  waits: WaitEvent[];
  loaded: boolean;
  load: () => Promise<void>;
  add: (w: WaitEvent) => Promise<void>;
  remove: (id: string) => Promise<void>;
  updateLabel: (
    id: string,
    category: Category,
    title: string,
    notes?: string,
  ) => Promise<void>;
  clearAll: () => Promise<void>;
}

// SQLite is the durable system of record; this store is a reactive in-memory
// cache so every screen re-renders on change. The data set (a few hundred rows)
// is small enough to keep fully in memory.
export const useWaits = create<WaitsStore>((set, get) => ({
  waits: [],
  loaded: false,

  load: async () => {
    try {
      const waits = await DB.getAllWaits();
      set({ waits, loaded: true });
    } catch {
      // Leave the cache empty but mark loaded so the UI shows empty states
      // rather than hanging; a later add()/load() can recover.
      set({ loaded: true });
    }
  },

  add: async (w) => {
    await DB.insertWait(w);
    set({ waits: [w, ...get().waits].sort((a, b) => b.startedAtWall - a.startedAtWall) });
  },

  remove: async (id) => {
    await DB.deleteWait(id);
    set({ waits: get().waits.filter((w) => w.id !== id) });
  },

  updateLabel: async (id, category, title, notes) => {
    await DB.updateWaitLabel(id, category, title, notes);
    set({
      waits: get().waits.map((w) =>
        w.id === id ? { ...w, category, title, notes } : w,
      ),
    });
  },

  clearAll: async () => {
    await DB.deleteAllWaits();
    set({ waits: [] });
  },
}));
