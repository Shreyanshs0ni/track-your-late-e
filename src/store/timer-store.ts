import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage } from '@/lib/kv';
import type { Category, PendingStop, TimerStatus } from '@/lib/types';
import * as Notif from '@/services/notifications';
import {
  clearPendingStop,
  readPendingStop,
  readWidgetState,
  syncWidget,
} from '@/services/widget-bridge';
import { useSettings } from '@/store/settings-store';

interface TimerState {
  status: TimerStatus;
  originStartWall: number | null; // when the wait first started (record + time-of-day)
  runStartWall: number | null; // anchor of the current running span
  accumulatedMs: number; // banked ACTIVE elapsed (excludes paused)
  pausedMs: number; // banked paused total
  pauseStartWall: number | null; // when the current pause began
  draftCategory: Category | null;
  draftTitle: string;
  reminderId: string | null;
  startPingId: string | null; // the opt-in "wait started" ping, so it can be cancelled
  pending: PendingStop | null; // a stopped-but-unlabeled wait awaiting Save
}

interface TimerActions {
  start: (category?: Category | null) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  stop: () => void;
  setDraftCategory: (c: Category | null) => void;
  clearPending: () => void;
  rearmReminder: () => Promise<void>;
  reconcileReminderOnLaunch: () => Promise<void>;
  reconcileFromWidget: () => void;
}

const IDLE: TimerState = {
  status: 'idle',
  originStartWall: null,
  runStartWall: null,
  accumulatedMs: 0,
  pausedMs: 0,
  pauseStartWall: null,
  draftCategory: null,
  draftTitle: '',
  reminderId: null,
  startPingId: null,
  pending: null,
};

async function scheduleIfEnabled(): Promise<string | null> {
  const s = useSettings.getState();
  if (!s.reminderEnabled) return null;
  return Notif.scheduleReminder(s.reminderIntervalSec);
}

// Serializes reminder cancel+schedule so rapid settings changes / reconciles
// can't interleave and orphan a repeating notification.
let reminderChain: Promise<void> = Promise.resolve();

export const useTimer = create<TimerState & TimerActions>()(
  persist(
    (set, get) => ({
      ...IDLE,

      start: async (category = null) => {
        if (get().pending != null) return; // never clobber an unlabeled stopped wait
        clearPendingStop(); // drop any unconsumed widget Stop hand-off
        const now = Date.now();
        set({
          ...IDLE,
          status: 'running',
          originStartWall: now,
          runStartWall: now,
          draftCategory: category,
        });
        syncWidget(get());
        if (useSettings.getState().notifyOnStart) {
          const pid = await Notif.fireStartPing();
          if (get().status === 'running') set({ startPingId: pid });
          else await Notif.cancelReminder(pid);
        }
        const id = await scheduleIfEnabled();
        if (id) {
          // The user may have stopped/paused during the async round-trip; if so,
          // cancel the just-scheduled notification rather than orphaning it.
          if (get().status === 'running') set({ reminderId: id });
          else await Notif.cancelReminder(id);
        }
      },

      pause: async () => {
        const s = get();
        if (s.status !== 'running' || s.runStartWall == null) return;
        const now = Date.now();
        set({
          status: 'paused',
          accumulatedMs: s.accumulatedMs + (now - s.runStartWall),
          runStartWall: null,
          pauseStartWall: now,
        });
        syncWidget(get());
        await Notif.cancelReminder(s.reminderId);
        set({ reminderId: null });
      },

      resume: async () => {
        const s = get();
        if (s.status !== 'paused') return;
        const now = Date.now();
        set({
          status: 'running',
          pausedMs: s.pausedMs + (s.pauseStartWall ? now - s.pauseStartWall : 0),
          pauseStartWall: null,
          runStartWall: now,
        });
        syncWidget(get());
        const id = await scheduleIfEnabled();
        if (id) {
          if (get().status === 'running') set({ reminderId: id });
          else await Notif.cancelReminder(id);
        }
      },

      stop: () => {
        const s = get();
        if (s.status === 'idle') return;
        const now = Date.now();
        let duration = s.accumulatedMs;
        let paused = s.pausedMs;
        if (s.status === 'running' && s.runStartWall != null) {
          duration += now - s.runStartWall;
        }
        if (s.status === 'paused' && s.pauseStartWall != null) {
          paused += now - s.pauseStartWall;
        }
        const pending: PendingStop = {
          startedAtWall: s.originStartWall ?? now,
          endedAtWall: now,
          durationMs: Math.max(0, duration),
          pausedMs: Math.max(0, paused),
          category: s.draftCategory,
          title: s.draftTitle,
        };
        void Notif.cancelReminder(s.reminderId);
        void Notif.cancelReminder(s.startPingId);
        clearPendingStop(); // discard any unconsumed widget Stop hand-off
        set({ ...IDLE, pending });
        syncWidget(get());
      },

      setDraftCategory: (c) => {
        set({ draftCategory: c });
        syncWidget(get());
      },

      clearPending: () => set({ pending: null }),

      // Re-arm the live reminder after a settings change (interval/toggle).
      // Serialized so rapid changes can't interleave and orphan a reminder.
      rearmReminder: () => {
        reminderChain = reminderChain.then(async () => {
          const s = get();
          if (s.reminderId) {
            await Notif.cancelReminder(s.reminderId);
            set({ reminderId: null });
          }
          if (s.status !== 'running') return;
          const id = await scheduleIfEnabled();
          if (id) {
            if (get().status === 'running') set({ reminderId: id });
            else await Notif.cancelReminder(id);
          }
        });
        return reminderChain;
      },

      // On app launch, recover from Android dropping scheduled alarms (reboot /
      // force-stop) WITHOUT creating an iOS duplicate: only reschedule if the
      // persisted id is no longer registered with the OS.
      reconcileReminderOnLaunch: async () => {
        const s = get();
        if (s.status === 'running' && useSettings.getState().reminderEnabled) {
          const ids = await Notif.getScheduledIds();
          const present = !!s.reminderId && ids.includes(s.reminderId);
          if (!present) {
            await Notif.cancelReminder(s.reminderId);
            const id = await scheduleIfEnabled();
            set({ reminderId: id });
          }
        } else if (s.reminderId) {
          await Notif.cancelReminder(s.reminderId);
          set({ reminderId: null });
        }
      },

      // Fold widget-side button presses (Start/Pause/Resume/Stop) back into the
      // store when the app returns to foreground. The widget mutates shared state
      // while JS is asleep, so the widget blob is authoritative for the
      // active-elapsed anchors here.
      reconcileFromWidget: () => {
        const ws = readWidgetState();
        const ps = readPendingStop();

        // 1) Drain a widget-initiated Stop into a pending wait (preserve its
        //    duration). Do NOT reset the live timer here: a Stop-then-Start done
        //    entirely on the widget must keep the freshly started wait, which
        //    step 2 adopts below.
        if (ps && get().pending == null) {
          clearPendingStop();
          set({
            pending: {
              startedAtWall: ps.startedAtWall,
              endedAtWall: ps.endedAtWall,
              durationMs: ps.durationMs,
              pausedMs: 0,
              category: get().draftCategory,
              title: get().draftTitle,
            },
          });
        }

        // 2) Reconcile the live timer with the widget blob.
        if (!ws) return;
        const s = get();
        const storeActive = s.status !== 'idle';
        const now = Date.now();

        if (!ws.isActive) {
          // Widget idle. If we just drained its Stop, mirror idle into the store.
          if (storeActive && ps) {
            void Notif.cancelReminder(s.reminderId);
            void Notif.cancelReminder(s.startPingId);
            set({
              status: 'idle',
              originStartWall: null,
              runStartWall: null,
              accumulatedMs: 0,
              pausedMs: 0,
              pauseStartWall: null,
              reminderId: null,
              startPingId: null,
              draftCategory: null,
              draftTitle: '',
            });
          }
          return;
        }

        if (!storeActive) {
          // Widget started a wait while the app was idle — adopt it.
          set({
            status: ws.isPaused ? 'paused' : 'running',
            originStartWall: ws.startedAtWall || now,
            runStartWall: ws.isPaused ? null : (ws.runStartWall ?? now),
            accumulatedMs: ws.accumulatedMs,
            pauseStartWall: ws.isPaused ? now : null,
          });
          void get().rearmReminder();
          return;
        }

        // Both active: the widget blob is >= the store's knowledge (the app syncs
        // on every in-app transition), so adopt its elapsed anchors verbatim —
        // this keeps durationMs correct across widget pause/resume cycles. Fold
        // any open in-app pause span into pausedMs using the widget resume time.
        const wasPaused = s.status === 'paused';
        let pausedMs = s.pausedMs;
        if (wasPaused && !ws.isPaused && s.pauseStartWall != null) {
          pausedMs += Math.max(0, (ws.runStartWall ?? now) - s.pauseStartWall);
        }
        set({
          status: ws.isPaused ? 'paused' : 'running',
          accumulatedMs: ws.accumulatedMs,
          runStartWall: ws.isPaused ? null : (ws.runStartWall ?? now),
          pauseStartWall: ws.isPaused ? (s.pauseStartWall ?? now) : null,
          pausedMs,
        });
        if (wasPaused !== ws.isPaused) void get().rearmReminder();
        syncWidget(get());
      },
    }),
    {
      name: 'tyl-timer',
      storage: persistStorage,
      partialize: (s) => ({
        status: s.status,
        originStartWall: s.originStartWall,
        runStartWall: s.runStartWall,
        accumulatedMs: s.accumulatedMs,
        pausedMs: s.pausedMs,
        pauseStartWall: s.pauseStartWall,
        draftCategory: s.draftCategory,
        draftTitle: s.draftTitle,
        reminderId: s.reminderId,
        startPingId: s.startPingId,
        pending: s.pending,
      }),
    },
  ),
);
