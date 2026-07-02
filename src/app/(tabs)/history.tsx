import { Fragment } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, EmptyState, Header, Screen } from '@/components/ui';
import { categoryMeta } from '@/constants/categories';
import { radius, sp, useColors } from '@/constants/tokens';
import { useHaptic } from '@/lib/haptics';
import { headlineInsight } from '@/lib/insights';
import { dayKey, dayLabel, formatDuration, formatTimeOfDay } from '@/lib/time';
import type { WaitEvent } from '@/lib/types';
import { useWaits } from '@/store/waits-store';

function groupByDay(waits: WaitEvent[]): { day: string; epoch: number; items: WaitEvent[] }[] {
  const map = new Map<string, WaitEvent[]>();
  for (const w of waits) {
    const k = dayKey(w.startedAtWall);
    const arr = map.get(k) ?? [];
    arr.push(w);
    map.set(k, arr);
  }
  return [...map.entries()].map(([day, items]) => ({
    day,
    epoch: items[0].startedAtWall,
    items,
  }));
}

export default function HistoryScreen() {
  const c = useColors();
  const haptic = useHaptic();
  const waits = useWaits((s) => s.waits);
  const remove = useWaits((s) => s.remove);

  const confirmDelete = (w: WaitEvent) => {
    Alert.alert('Delete this wait?', `"${w.title}" · ${formatDuration(w.durationMs)}`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          haptic('warning');
          remove(w.id);
        },
      },
    ]);
  };

  if (waits.length === 0) {
    return (
      <Screen>
        <Header title="History" subtitle="Every wait you've logged" />
        <EmptyState
          emoji="🗂️"
          title="Nothing here yet"
          subtitle="Finished waits will appear here, grouped by day."
        />
      </Screen>
    );
  }

  const groups = groupByDay(waits);

  return (
    <Screen>
      <Header title="History" subtitle={`${waits.length} waits logged`} />
      {groups.map((g) => (
        <Fragment key={g.day}>
          <Text style={[styles.dayLabel, { color: c.textDim }]}>{dayLabel(g.epoch)}</Text>
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {g.items.map((w, i) => {
              const meta = categoryMeta(w.category);
              return (
                <Pressable
                  key={w.id}
                  onLongPress={() => confirmDelete(w)}
                  style={({ pressed }) => [
                    styles.row,
                    i > 0 && { borderTopColor: c.border, borderTopWidth: StyleSheet.hairlineWidth },
                    pressed && { opacity: 0.6 },
                  ]}>
                  <View style={[styles.emojiWrap, { backgroundColor: meta.color + '22' }]}>
                    <Text style={{ fontSize: 18 }}>{meta.emoji}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.title, { color: c.text }]} numberOfLines={1}>
                      {w.title}
                    </Text>
                    <Text style={[styles.meta, { color: c.textDim }]}>
                      {formatTimeOfDay(w.startedAtWall)} · {headlineInsight(w.durationMs).text}
                    </Text>
                  </View>
                  <Text style={[styles.duration, { color: c.text }]}>
                    {formatDuration(w.durationMs)}
                  </Text>
                </Pressable>
              );
            })}
          </Card>
        </Fragment>
      ))}
      <Text style={[styles.hint, { color: c.textDim }]}>Long-press a wait to delete it.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dayLabel: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: sp(4),
    marginBottom: sp(2),
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: sp(3), padding: sp(3.5) },
  emojiWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 16, fontWeight: '600' },
  meta: { fontSize: 13, marginTop: sp(0.5) },
  duration: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  hint: { fontSize: 12, textAlign: 'center', marginTop: sp(5) },
});
