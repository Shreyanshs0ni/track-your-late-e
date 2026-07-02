import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CategoryPicker } from '@/components/CategoryPicker';
import { ActionButton, SectionTitle } from '@/components/ui';
import { radius, sp, useColors } from '@/constants/tokens';
import { useHaptic } from '@/lib/haptics';
import { newId } from '@/lib/id';
import { headlineInsight } from '@/lib/insights';
import { formatDuration } from '@/lib/time';
import type { Category } from '@/lib/types';
import { useSettings } from '@/store/settings-store';
import { useTimer } from '@/store/timer-store';
import { useWaits } from '@/store/waits-store';

export default function StopLabelScreen() {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const haptic = useHaptic();

  const pending = useTimer((s) => s.pending);
  const clearPending = useTimer((s) => s.clearPending);
  const defaultCategory = useSettings((s) => s.defaultCategory);
  const addWait = useWaits((s) => s.add);

  const [category, setCategory] = useState<Category>(
    pending?.category ?? defaultCategory,
  );
  const [title, setTitle] = useState(pending?.title ?? '');
  const [notes, setNotes] = useState('');

  // If opened with nothing to label, bail out. Mount-only: we must NOT re-fire
  // when `pending` becomes null after Save/Discard (that calls router.back()
  // itself — re-firing here would pop an extra screen).
  useEffect(() => {
    if (!useTimer.getState().pending) router.back();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const insight = useMemo(
    () => (pending ? headlineInsight(pending.durationMs) : null),
    [pending],
  );

  const onDiscard = useCallback(() => {
    haptic('warning');
    clearPending();
    router.back();
  }, [haptic, clearPending, router]);

  // Treat Android hardware-back as Discard so a pending wait is never orphaned.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onDiscard();
        return true;
      });
      return () => sub.remove();
    }, [onDiscard]),
  );

  if (!pending) return null;

  const onSave = () => {
    haptic('success');
    addWait({
      id: newId(),
      category,
      title: title.trim() || 'Untitled wait',
      startedAtWall: pending.startedAtWall,
      endedAtWall: pending.endedAtWall,
      durationMs: pending.durationMs,
      pausedMs: pending.pausedMs,
      notes: notes.trim() || undefined,
      createdAt: Date.now(),
    });
    clearPending();
    router.back();
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        contentContainerStyle={{
          padding: sp(4),
          paddingTop: sp(4),
          paddingBottom: insets.bottom + sp(8),
        }}
        keyboardShouldPersistTaps="handled">
        <View style={[styles.grab, { backgroundColor: c.border }]} />

        <View style={[styles.hero, { backgroundColor: c.accentSoft }]}>
          <Text style={[styles.heroLabel, { color: c.textDim }]}>You waited</Text>
          <Text style={[styles.heroDuration, { color: c.text }]}>
            {formatDuration(pending.durationMs)}
          </Text>
          {insight ? (
            <Text style={[styles.heroInsight, { color: c.text }]}>{insight.text}</Text>
          ) : null}
          {pending.pausedMs > 1000 ? (
            <Text style={[styles.heroPaused, { color: c.textDim }]}>
              (paused {formatDuration(pending.pausedMs)}, not counted)
            </Text>
          ) : null}
        </View>

        <SectionTitle>What were you waiting for?</SectionTitle>
        <CategoryPicker value={category} onChange={setCategory} />

        <SectionTitle>Who took this long?</SectionTitle>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. The clinic front desk"
          placeholderTextColor={c.textDim}
          style={[styles.input, { backgroundColor: c.card, borderColor: c.border, color: c.text }]}
          returnKeyType="done"
          autoFocus
        />

        <SectionTitle>Notes (optional)</SectionTitle>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Anything worth remembering…"
          placeholderTextColor={c.textDim}
          multiline
          style={[
            styles.input,
            styles.notes,
            { backgroundColor: c.card, borderColor: c.border, color: c.text },
          ]}
        />

        <View style={{ height: sp(6) }} />
        <ActionButton label="Save this wait" color={c.accent} onPress={onSave} />
        <View style={{ height: sp(3) }} />
        <Pressable onPress={onDiscard} style={styles.discard} hitSlop={8}>
          <Text style={[styles.discardText, { color: c.stop }]}>Discard</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  grab: {
    width: 40,
    height: 5,
    borderRadius: radius.pill,
    alignSelf: 'center',
    marginBottom: sp(4),
  },
  hero: {
    borderRadius: radius.lg,
    padding: sp(5),
    alignItems: 'center',
    marginBottom: sp(3),
    gap: sp(1),
  },
  heroLabel: { fontSize: 14, fontWeight: '600' },
  heroDuration: { fontSize: 44, fontWeight: '800', letterSpacing: -1 },
  heroInsight: { fontSize: 17, fontWeight: '600', marginTop: sp(1) },
  heroPaused: { fontSize: 12, marginTop: sp(1) },
  input: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: sp(4),
    paddingVertical: sp(3.5),
    fontSize: 16,
  },
  notes: { minHeight: 80, textAlignVertical: 'top' },
  discard: { alignItems: 'center', paddingVertical: sp(2) },
  discardText: { fontSize: 16, fontWeight: '600' },
});
