import { StyleSheet, Text, View } from 'react-native';

import { CategoryBars, MonthlyBars } from '@/components/charts';
import { Card, EmptyState, Header, Screen, SectionTitle, StatTile } from '@/components/ui';
import { sp, useColors } from '@/constants/tokens';
import { headlineInsight } from '@/lib/insights';
import {
  byCategory,
  inMonth,
  lastNMonthKeys,
  monthlyTotals,
  summarize,
} from '@/lib/stats';
import { formatDuration, monthKey, monthLabel } from '@/lib/time';
import { useWaits } from '@/store/waits-store';

export default function DashboardScreen() {
  const c = useColors();
  const waits = useWaits((s) => s.waits);

  const thisKey = monthKey(Date.now());
  const monthWaits = inMonth(waits, thisKey);
  const sum = summarize(monthWaits);
  const months = lastNMonthKeys(6);
  const monthly = monthlyTotals(waits, months);
  const cats = byCategory(monthWaits);
  const headline = headlineInsight(sum.totalMs);

  if (waits.length === 0) {
    return (
      <Screen>
        <Header title="Stats" subtitle="Your waiting, visualized" />
        <EmptyState
          emoji="📊"
          title="No waits tracked yet"
          subtitle="Start a wait on the Home tab. Your monthly totals and insights show up here."
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Header title="Stats" subtitle={monthLabel(thisKey)} />

      <Card style={[styles.hero, { backgroundColor: c.accentSoft }]}>
        <Text style={[styles.heroTop, { color: c.textDim }]}>This month you&apos;ve waited</Text>
        <Text style={[styles.heroBig, { color: c.text }]}>{formatDuration(sum.totalMs)}</Text>
        {sum.totalMs > 0 ? (
          <Text style={[styles.heroSub, { color: c.text }]}>
            {`That's ${headline.text} you could've enjoyed.`}
          </Text>
        ) : null}
      </Card>

      <View style={styles.grid}>
        <StatTile label="Waits" value={String(sum.count)} />
        <StatTile label="Average" value={formatDuration(sum.avgMs)} />
      </View>
      <View style={[styles.grid, { marginTop: sp(3) }]}>
        <StatTile label="Longest" value={formatDuration(sum.longestMs)} />
        <StatTile label="Total" value={formatDuration(sum.totalMs)} />
      </View>

      <SectionTitle>Last 6 months</SectionTitle>
      <Card>
        <MonthlyBars data={monthly} highlightKey={thisKey} />
      </Card>

      <SectionTitle>By category this month</SectionTitle>
      <Card>
        {cats.length ? (
          <CategoryBars data={cats} />
        ) : (
          <Text style={{ color: c.textDim }}>No categorized waits this month.</Text>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: sp(1), paddingVertical: sp(6), marginBottom: sp(4) },
  heroTop: { fontSize: 14, fontWeight: '600' },
  heroBig: { fontSize: 44, fontWeight: '800', letterSpacing: -1 },
  heroSub: { fontSize: 16, fontWeight: '600', textAlign: 'center', marginTop: sp(1) },
  grid: { flexDirection: 'row', gap: sp(3) },
});
