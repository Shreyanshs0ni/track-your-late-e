import { StyleSheet, Text, View } from 'react-native';

import { categoryMeta } from '@/constants/categories';
import { radius, sp, useColors } from '@/constants/tokens';
import { formatDuration, monthShort } from '@/lib/time';
import type { Category } from '@/lib/types';

const CHART_HEIGHT = 132;

/** Lightweight vertical bar chart built from Views — no native chart dependency. */
export function MonthlyBars({
  data,
  highlightKey,
}: {
  data: { key: string; ms: number }[];
  highlightKey?: string;
}) {
  const c = useColors();
  const max = Math.max(1, ...data.map((d) => d.ms));
  return (
    <View style={styles.barsRow}>
      {data.map((d) => {
        const isNow = d.key === highlightKey;
        const h = d.ms > 0 ? Math.max(4, (d.ms / max) * CHART_HEIGHT) : 2;
        return (
          <View key={d.key} style={styles.barCol}>
            <Text style={[styles.barValue, { color: c.textDim }]} numberOfLines={1}>
              {d.ms > 0 ? formatDuration(d.ms) : ''}
            </Text>
            <View style={[styles.barTrack, { height: CHART_HEIGHT, backgroundColor: c.track }]}>
              <View
                style={[
                  styles.barFill,
                  { height: h, backgroundColor: isNow ? c.accent : c.border },
                ]}
              />
            </View>
            <Text style={[styles.barLabel, { color: isNow ? c.text : c.textDim }]}>
              {monthShort(d.key)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** Horizontal category breakdown bars. */
export function CategoryBars({
  data,
}: {
  data: { category: Category; ms: number; count: number }[];
}) {
  const c = useColors();
  const total = Math.max(1, data.reduce((a, d) => a + d.ms, 0));
  return (
    <View style={{ gap: sp(3) }}>
      {data.map((d) => {
        const meta = categoryMeta(d.category);
        const pct = Math.round((d.ms / total) * 100);
        return (
          <View key={d.category} style={{ gap: sp(1.5) }}>
            <View style={styles.catHeader}>
              <Text style={[styles.catLabel, { color: c.text }]}>
                {meta.emoji} {meta.label}
              </Text>
              <Text style={[styles.catValue, { color: c.textDim }]}>
                {formatDuration(d.ms)} · {pct}%
              </Text>
            </View>
            <View style={[styles.catTrack, { backgroundColor: c.track }]}>
              <View
                style={{
                  width: `${Math.max(3, pct)}%`,
                  height: '100%',
                  borderRadius: radius.pill,
                  backgroundColor: meta.color,
                }}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: sp(2),
  },
  barCol: { flex: 1, alignItems: 'center', gap: sp(1.5) },
  barValue: { fontSize: 10, fontWeight: '600', height: 14 },
  barTrack: {
    width: '70%',
    borderRadius: radius.sm,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: { width: '100%', borderRadius: radius.sm },
  barLabel: { fontSize: 11, fontWeight: '600' },
  catHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  catLabel: { fontSize: 14, fontWeight: '600' },
  catValue: { fontSize: 13 },
  catTrack: { height: 10, borderRadius: radius.pill, overflow: 'hidden' },
});
