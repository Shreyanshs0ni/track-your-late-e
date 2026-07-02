import { Alert, Share, StyleSheet, Switch, Text, View } from 'react-native';

import { CategoryPicker } from '@/components/CategoryPicker';
import { ActionButton, Card, Screen, SectionTitle } from '@/components/ui';
import { Chip } from '@/components/ui';
import { sp, useColors } from '@/constants/tokens';
import { cancelAllReminders, sendTestReminder } from '@/services/notifications';
import { useSettings } from '@/store/settings-store';
import { useTimer } from '@/store/timer-store';
import { useWaits } from '@/store/waits-store';

const INTERVALS: { label: string; sec: number }[] = [
  { label: '5 min', sec: 300 },
  { label: '10 min', sec: 600 },
  { label: '15 min', sec: 900 },
  { label: '30 min', sec: 1800 },
];

function Row({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  const c = useColors();
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowLabel, { color: c.text }]}>{label}</Text>
        {description ? (
          <Text style={[styles.rowDesc, { color: c.textDim }]}>{description}</Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export default function SettingsScreen() {
  const c = useColors();
  const s = useSettings();
  const waits = useWaits((w) => w.waits);
  const clearAll = useWaits((w) => w.clearAll);

  const onExport = async () => {
    const payload = JSON.stringify({ exportedAt: Date.now(), waits }, null, 2);
    try {
      await Share.share({ message: payload });
    } catch {
      // user cancelled
    }
  };

  const onTest = async () => {
    const ok = await sendTestReminder();
    Alert.alert(
      ok ? 'Test reminder sent' : 'Notifications not permitted',
      ok
        ? 'It should arrive in a few seconds.'
        : 'Enable notifications for Track Your Late in your system settings.',
    );
  };

  const onWipe = () => {
    Alert.alert(
      'Clear all data?',
      'This permanently deletes every logged wait. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: () => {
            clearAll();
            cancelAllReminders();
            // Re-sync the live timer's reminder (cancelAll just nuked it).
            void useTimer.getState().rearmReminder();
          },
        },
      ],
    );
  };

  return (
    <Screen topInset={false}>
      <SectionTitle>Reminders</SectionTitle>
      <Card>
        <Row
          label='"Still waiting?" nudges'
          description="A local notification while a wait is active.">
          <Switch
            value={s.reminderEnabled}
            onValueChange={(v) => {
              s.update('reminderEnabled', v);
              useTimer.getState().rearmReminder();
            }}
          />
        </Row>
        {s.reminderEnabled ? (
          <View style={{ marginTop: sp(3), gap: sp(2) }}>
            <Text style={[styles.rowDesc, { color: c.textDim }]}>Nudge me every</Text>
            <View style={styles.chips}>
              {INTERVALS.map((it) => (
                <Chip
                  key={it.sec}
                  label={it.label}
                  selected={s.reminderIntervalSec === it.sec}
                  onPress={() => {
                    s.update('reminderIntervalSec', it.sec);
                    useTimer.getState().rearmReminder();
                  }}
                />
              ))}
            </View>
            <Text style={[styles.note, { color: c.textDim }]}>
              On Android this is a soft, battery-friendly nudge (about this often, not
              exact).
            </Text>
          </View>
        ) : null}

        <View style={{ marginTop: sp(4) }}>
          <Row
            label="Ping when a wait starts"
            description="A one-time notification the moment you tap Start.">
            <Switch
              value={s.notifyOnStart}
              onValueChange={(v) => s.update('notifyOnStart', v)}
            />
          </Row>
        </View>

        <View style={{ marginTop: sp(4) }}>
          <ActionButton
            label="Send a test reminder"
            color={c.accent}
            variant="ghost"
            onPress={onTest}
          />
        </View>
      </Card>

      <SectionTitle>Defaults</SectionTitle>
      <Card>
        <Text style={[styles.rowLabel, { color: c.text, marginBottom: sp(3) }]}>
          Default category
        </Text>
        <CategoryPicker
          value={s.defaultCategory}
          onChange={(cat) => s.update('defaultCategory', cat)}
        />
      </Card>

      <SectionTitle>Insights</SectionTitle>
      <Card>
        <Row label="Distance units" description="Used for walking-distance insights.">
          <View style={styles.chips}>
            <Chip
              label="km"
              selected={s.unitSystem === 'metric'}
              onPress={() => s.update('unitSystem', 'metric')}
            />
            <Chip
              label="mi"
              selected={s.unitSystem === 'imperial'}
              onPress={() => s.update('unitSystem', 'imperial')}
            />
          </View>
        </Row>
      </Card>

      <SectionTitle>Feedback</SectionTitle>
      <Card>
        <Row label="Haptics" description="Vibrations on start, stop, and save.">
          <Switch value={s.haptics} onValueChange={(v) => s.update('haptics', v)} />
        </Row>
      </Card>

      <SectionTitle>Data</SectionTitle>
      <Card style={{ gap: sp(3) }}>
        <Text style={[styles.note, { color: c.textDim }]}>
          Everything lives on this device. Nothing is uploaded.
        </Text>
        <ActionButton
          label={`Export ${waits.length} waits (JSON)`}
          color={c.accent}
          variant="ghost"
          onPress={onExport}
          disabled={waits.length === 0}
        />
        <ActionButton label="Clear all data" color={c.stop} variant="ghost" onPress={onWipe} />
      </Card>

      <Text style={[styles.footer, { color: c.textDim }]}>
        Track Your Late · offline waiting tracker
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: sp(3) },
  rowLabel: { fontSize: 16, fontWeight: '600' },
  rowDesc: { fontSize: 13, marginTop: sp(0.5) },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: sp(2) },
  note: { fontSize: 12, lineHeight: 17 },
  footer: { fontSize: 12, textAlign: 'center', marginTop: sp(8) },
});
