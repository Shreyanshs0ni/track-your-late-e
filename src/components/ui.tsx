import { type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, sp, useColors, type Palette } from '@/constants/tokens';

export function Screen({
  children,
  scroll = true,
  topInset = true,
}: {
  children: ReactNode;
  scroll?: boolean;
  topInset?: boolean;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const pad = {
    paddingHorizontal: sp(4),
    paddingTop: topInset ? insets.top + sp(2) : sp(2),
    paddingBottom: insets.bottom + sp(28),
  };
  if (!scroll) {
    return <View style={[{ flex: 1, backgroundColor: c.bg }, pad]}>{children}</View>;
  }
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={pad}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Header({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  const c = useColors();
  return (
    <View style={styles.headerRow}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.h1, { color: c.text }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: c.textDim }]}>{subtitle}</Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

export function Card({
  children,
  style,
  onPress,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  const c = useColors();
  const base: StyleProp<ViewStyle> = [
    styles.card,
    { backgroundColor: c.card, borderColor: c.border },
    style,
  ];
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [base, pressed && { opacity: 0.7 }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={base}>{children}</View>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  const c = useColors();
  return <Text style={[styles.sectionTitle, { color: c.textDim }]}>{children}</Text>;
}

export function StatTile({ label, value }: { label: string; value: string }) {
  const c = useColors();
  return (
    <View style={[styles.stat, { backgroundColor: c.card, borderColor: c.border }]}>
      <Text style={[styles.statValue, { color: c.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: c.textDim }]}>{label}</Text>
    </View>
  );
}

export function Chip({
  label,
  selected,
  color,
  onPress,
}: {
  label: string;
  selected?: boolean;
  color?: string;
  onPress?: () => void;
}) {
  const c = useColors();
  const tint = color ?? c.accent;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? tint : c.card,
          borderColor: selected ? tint : c.border,
        },
        pressed && { opacity: 0.75 },
      ]}>
      <Text style={[styles.chipText, { color: selected ? '#fff' : c.text }]}>{label}</Text>
    </Pressable>
  );
}

export function ActionButton({
  label,
  onPress,
  color,
  variant = 'solid',
  disabled,
}: {
  label: string;
  onPress: () => void;
  color: string;
  variant?: 'solid' | 'soft' | 'ghost';
  disabled?: boolean;
}) {
  const c = useColors();
  const bg = variant === 'solid' ? color : variant === 'soft' ? c.card : 'transparent';
  const fg = variant === 'solid' ? '#fff' : color;
  const border = variant === 'ghost' ? color : variant === 'soft' ? c.border : color;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, borderColor: border },
        pressed && { opacity: 0.8 },
        disabled && { opacity: 0.4 },
      ]}>
      <Text style={[styles.btnText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function EmptyState({
  emoji,
  title,
  subtitle,
}: {
  emoji: string;
  title: string;
  subtitle?: string;
}) {
  const c = useColors();
  return (
    <View style={styles.empty}>
      <Text style={{ fontSize: 48, marginBottom: sp(3) }}>{emoji}</Text>
      <Text style={[styles.emptyTitle, { color: c.text }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.emptySub, { color: c.textDim }]}>{subtitle}</Text>
      ) : null}
    </View>
  );
}

export const makeStyles = (c: Palette) => c; // placeholder for future themed style factories

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: sp(4),
    gap: sp(3),
  },
  h1: { fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { fontSize: 15, marginTop: sp(1) },
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: sp(4),
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: sp(2),
    marginTop: sp(2),
  },
  stat: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: sp(3),
  },
  statValue: { fontSize: 22, fontWeight: '800' },
  statLabel: { fontSize: 12, marginTop: sp(1) },
  chip: {
    paddingHorizontal: sp(3.5),
    paddingVertical: sp(2),
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  chipText: { fontSize: 14, fontWeight: '600' },
  btn: {
    borderRadius: radius.pill,
    borderWidth: 1.5,
    paddingVertical: sp(4),
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { fontSize: 17, fontWeight: '700' },
  empty: { alignItems: 'center', justifyContent: 'center', paddingVertical: sp(16) },
  emptyTitle: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  emptySub: { fontSize: 14, textAlign: 'center', marginTop: sp(2), maxWidth: 260 },
});
