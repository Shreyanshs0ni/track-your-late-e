import { useRootNavigationState, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CategoryPicker } from '@/components/CategoryPicker';
import { ActionButton, Card, Header, Screen, SectionTitle } from '@/components/ui';
import { WidgetPreview } from '@/components/WidgetPreview';
import { categoryMeta } from '@/constants/categories';
import { radius, sp, useColors } from '@/constants/tokens';
import { useNow } from '@/hooks/use-now';
import { useHaptic } from '@/lib/haptics';
import { headlineInsight } from '@/lib/insights';
import { formatClock, liveElapsedMs } from '@/lib/time';
import type { Category } from '@/lib/types';
import { useSettings } from '@/store/settings-store';
import { useTimer } from '@/store/timer-store';


export default function HomeScreen() {
  const c = useColors();
  const router = useRouter();
  const haptic = useHaptic();
  const timer = useTimer();
  const reminderEnabled = useSettings((s) => s.reminderEnabled);
  const reminderIntervalSec = useSettings((s) => s.reminderIntervalSec);
  const navState = useRootNavigationState();
  const [selected, setSelected] = useState<Category | null>(null);

  const now = useNow(timer.status === 'running');
  const elapsed = liveElapsedMs(timer, now);
  const active = timer.status !== 'idle';

  // Open the Stop & Label modal whenever there's an unlabeled stopped wait — from
  // the in-app Stop button, a cold launch (rehydrated pending), or a Stop tapped
  // on the widget (reconciled on foreground). Reactive to `pending`, guarded on
  // navigator readiness.
  useEffect(() => {
    if (navState?.key && timer.pending) router.push('/stop-label');
  }, [timer.pending, navState?.key, router]);

  const onStart = () => {
    haptic('medium');
    timer.start(selected);
  };
  const onPause = () => {
    haptic('light');
    timer.pause();
  };
  const onResume = () => {
    haptic('light');
    timer.resume();
  };
  const onStop = () => {
    haptic('warning');
    timer.stop(); // sets `pending` → the effect above opens the Stop & Label modal
  };

  const meta = categoryMeta(timer.draftCategory);

  return (
    <Screen>
      <Header
        title="Track Your Late"
        subtitle={active ? 'A wait is in progress' : 'Tap start when the waiting begins'}
        right={
          <Pressable
            onPress={() => router.push('/settings')}
            hitSlop={12}
            style={[
              styles.gear,
              {
                backgroundColor: c.card,
                borderColor: c.border,
              },
            ]}
          >
            <Text style={{ fontSize: 18 }}>⚙️</Text>
          </Pressable>
        }
      />

      {!active ? (
        <>
          <Card style={styles.idleCard}>
            <Text style={[styles.bigEmoji]}>⏳</Text>
            <Text style={[styles.idleClock, { color: c.text }]}>00:00</Text>
            <Text style={[styles.idleHint, { color: c.textDim }]}>
              Who&apos;s taking this long today?
            </Text>
          </Card>

          <SectionTitle>Pre-tag this wait (optional)</SectionTitle>
          <CategoryPicker value={selected} onChange={(cat) => setSelected(cat)} />

          <View style={{ height: sp(5) }} />
          <ActionButton label="▶  Start waiting" color={c.start} onPress={onStart} />
        </>
      ) : (
        <>
          <Card style={styles.activeCard}>
            <View style={[styles.catBadge, { backgroundColor: meta.color + '22' }]}>
              <Text style={{ fontSize: 15 }}>
                {meta.emoji} {timer.draftCategory ? meta.label : 'Waiting'}
              </Text>
            </View>
            <Text style={[styles.clock, { color: c.text }]}>{formatClock(elapsed)}</Text>
            <Text style={[styles.insight, { color: c.textDim }]}>
              {headlineInsight(elapsed).text} so far
            </Text>
            {timer.status === 'paused' ? (
              <Text style={[styles.pausedTag, { color: c.pause }]}>❚❚ Paused</Text>
            ) : reminderEnabled ? (
              <Text style={[styles.reminderTag, { color: c.textDim }]}>
                {`🔔 Nudging you every ${Math.round(reminderIntervalSec / 60)} min`}
              </Text>
            ) : null}
          </Card>

          <View style={styles.btnRow}>
            {timer.status === 'running' ? (
              <View style={{ flex: 1 }}>
                <ActionButton label="❚❚  Pause" color={c.pause} variant="ghost" onPress={onPause} />
              </View>
            ) : (
              <View style={{ flex: 1 }}>
                <ActionButton label="▶  Resume" color={c.start} variant="ghost" onPress={onResume} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <ActionButton label="■  Stop" color={c.stop} onPress={onStop} />
            </View>
          </View>
        </>
      )}

      <SectionTitle>Home-screen widget preview</SectionTitle>
      <WidgetPreview
        label={timer.draftCategory ? meta.label : 'Waiting'}
        clock={formatClock(elapsed)}
        status={timer.status}
      />
      <Text style={[styles.previewNote, { color: c.textDim }]}>
        This is how your live widget will look. Real start/pause buttons land in the
        iOS &amp; Android home-screen widgets (dev build required).
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  gear: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  idleCard: { alignItems: 'center', paddingVertical: sp(8), gap: sp(1) },
  bigEmoji: { fontSize: 44, marginBottom: sp(2) },
  idleClock: {
    fontSize: 52,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1,
  },
  idleHint: { fontSize: 15, marginTop: sp(1) },
  activeCard: { alignItems: 'center', paddingVertical: sp(7), gap: sp(2) },
  catBadge: { paddingHorizontal: sp(3), paddingVertical: sp(1.5), borderRadius: radius.pill },
  clock: {
    fontSize: 64,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -2,
  },
  insight: { fontSize: 15 },
  pausedTag: { fontSize: 15, fontWeight: '700', marginTop: sp(1) },
  reminderTag: { fontSize: 13, marginTop: sp(1) },
  btnRow: { flexDirection: 'row', gap: sp(3), marginTop: sp(5), marginBottom: sp(6) },
  previewNote: { fontSize: 12, textAlign: 'center', marginTop: sp(3), lineHeight: 17 },
});
