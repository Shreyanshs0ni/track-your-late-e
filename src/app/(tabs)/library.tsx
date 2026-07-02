import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card, Chip, EmptyState, Header, Screen } from '@/components/ui';
import { ACTIVITIES } from '@/constants/activities';
import { sp, useColors } from '@/constants/tokens';
import { insightsFor } from '@/lib/insights';
import { inMonth } from '@/lib/stats';
import { formatDuration, monthKey } from '@/lib/time';
import { useSettings } from '@/store/settings-store';
import { useWaits } from '@/store/waits-store';

const activityById = Object.fromEntries(ACTIVITIES.map((a) => [a.id, a]));

export default function LibraryScreen() {
  const c = useColors();
  const waits = useWaits((s) => s.waits);
  const unit = useSettings((s) => s.unitSystem);
  const [period, setPeriod] = useState<'month' | 'all'>('month');

  const scoped = period === 'month' ? inMonth(waits, monthKey(Date.now())) : waits;
  const total = scoped.reduce((a, w) => a + w.durationMs, 0);
  const insights = insightsFor(total, unit);

  return (
    <Screen>
      <Header title="Library" subtitle="Your waiting, translated" />

      <View style={styles.segment}>
        <Chip label="This month" selected={period === 'month'} onPress={() => setPeriod('month')} />
        <Chip label="All time" selected={period === 'all'} onPress={() => setPeriod('all')} />
      </View>

      {total === 0 ? (
        <EmptyState
          emoji="✨"
          title="No waiting to translate yet"
          subtitle="Once you log some waits, see what you could've done with that time instead."
        />
      ) : (
        <>
          <Card style={[styles.hero, { backgroundColor: c.accentSoft }]}>
            <Text style={[styles.heroLabel, { color: c.textDim }]}>
              {period === 'month' ? 'This month' : 'All time'} you waited
            </Text>
            <Text style={[styles.heroBig, { color: c.text }]}>{formatDuration(total)}</Text>
            {insights.length ? (
              <Text style={[styles.heroSub, { color: c.text }]}>
                In that time you could have…
              </Text>
            ) : null}
          </Card>

          {insights.length ? (
            <View style={styles.grid}>
              {insights.map((ins) => {
                const a = activityById[ins.activityId];
                return (
                  <View
                    key={ins.activityId}
                    style={[styles.tile, { backgroundColor: c.card, borderColor: c.border }]}>
                    <Text style={styles.tileEmoji}>{a?.emoji ?? '✨'}</Text>
                    <Text style={[styles.tileQty, { color: c.text }]}>
                      {ins.quantity.toLocaleString()}
                    </Text>
                    <Text style={[styles.tileLabel, { color: c.textDim }]} numberOfLines={2}>
                      {a?.label ?? ins.activityId}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : (
            <Text style={[styles.note, { color: c.textDim }]}>
              Not even a full minute of waiting yet — barely worth a sigh. 😌
            </Text>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', gap: sp(2), marginBottom: sp(4) },
  hero: { alignItems: 'center', gap: sp(1), paddingVertical: sp(6), marginBottom: sp(4) },
  heroLabel: { fontSize: 14, fontWeight: '600' },
  heroBig: { fontSize: 44, fontWeight: '800', letterSpacing: -1 },
  heroSub: { fontSize: 15, marginTop: sp(1) },
  note: { fontSize: 14, textAlign: 'center', paddingVertical: sp(6) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: sp(3) },
  tile: {
    width: '47%',
    flexGrow: 1,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: sp(4),
    alignItems: 'center',
    gap: sp(1),
  },
  tileEmoji: { fontSize: 30 },
  tileQty: { fontSize: 26, fontWeight: '800' },
  tileLabel: { fontSize: 13, textAlign: 'center' },
});
