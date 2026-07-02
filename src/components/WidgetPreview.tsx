import { StyleSheet, Text, View } from 'react-native';

import { radius, sp } from '@/constants/tokens';
import type { TimerStatus } from '@/lib/types';

// A pure-JS mock of the native home-screen widget. Lets the widget's look be
// iterated in Expo Go without a dev-client rebuild. The real WidgetKit (iOS) /
// RemoteViews (Android) widgets render the same content at M3/M4.
export function WidgetPreview({
  label,
  clock,
  status,
}: {
  label: string;
  clock: string;
  status: TimerStatus;
}) {
  const active = status !== 'idle';
  const accent = status === 'paused' ? '#FBBF24' : active ? '#34D399' : '#F59E0B';
  return (
    <View style={styles.frame}>
      <View style={styles.topRow}>
        <Text style={styles.brand}>⏳ Track Your Late</Text>
        <View style={[styles.dot, { backgroundColor: accent }]} />
      </View>
      <Text style={styles.label} numberOfLines={1}>
        {active ? label : 'Not waiting'}
      </Text>
      <Text style={styles.clock}>{active ? clock : '00:00'}</Text>
      <View style={styles.btnRow}>
        {!active ? (
          <View style={[styles.wbtn, { backgroundColor: '#22C55E' }]}>
            <Text style={styles.wbtnText}>▶  Start</Text>
          </View>
        ) : (
          <>
            <View style={[styles.wbtn, { backgroundColor: status === 'paused' ? '#22C55E' : '#F59E0B' }]}>
              <Text style={styles.wbtnText}>{status === 'paused' ? '▶  Resume' : '❚❚  Pause'}</Text>
            </View>
            <View style={[styles.wbtn, { backgroundColor: '#EF4444', flex: 0, paddingHorizontal: sp(4) }]}>
              <Text style={styles.wbtnText}>■</Text>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: '#101114',
    borderRadius: radius.lg,
    padding: sp(4),
    gap: sp(1.5),
    width: 200,
    alignSelf: 'center',
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { color: '#9CA3AF', fontSize: 11, fontWeight: '700' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { color: '#D1D5DB', fontSize: 13, fontWeight: '600', marginTop: sp(1) },
  clock: {
    color: '#fff',
    fontSize: 34,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1,
  },
  btnRow: { flexDirection: 'row', gap: sp(2), marginTop: sp(2) },
  wbtn: {
    flex: 1,
    borderRadius: radius.md,
    paddingVertical: sp(2.5),
    alignItems: 'center',
    justifyContent: 'center',
  },
  wbtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
});
