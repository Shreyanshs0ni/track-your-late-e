import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/ui';
import { CATEGORIES } from '@/constants/categories';
import { sp } from '@/constants/tokens';
import type { Category } from '@/lib/types';

export function CategoryPicker({
  value,
  onChange,
}: {
  value: Category | null;
  onChange: (c: Category) => void;
}) {
  return (
    <View style={styles.wrap}>
      {CATEGORIES.map((cat) => (
        <Chip
          key={cat.id}
          label={`${cat.emoji} ${cat.label}`}
          color={cat.color}
          selected={value === cat.id}
          onPress={() => onChange(cat.id)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: sp(2) },
});
