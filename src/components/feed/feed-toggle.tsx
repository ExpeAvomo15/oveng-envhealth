import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import type { FeedMode } from '@/lib/feed';
import { spacing } from '@/theme';

const OPTIONS: { key: FeedMode; label: string }[] = [
  { key: 'para-ti', label: 'Para ti' },
  { key: 'siguiendo', label: 'Siguiendo' },
];

/** Selector del feed: todas las publicaciones o solo las de quien sigo. */
export function FeedToggle({
  mode,
  onChange,
}: {
  mode: FeedMode;
  onChange: (mode: FeedMode) => void;
}) {
  return (
    <View style={styles.group} accessibilityRole="tablist">
      {OPTIONS.map((option) => {
        const selected = option.key === mode;
        return (
          <Pressable
            key={option.key}
            onPress={() => onChange(option.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={[styles.option, selected && styles.optionSelected]}>
            <Text variant="title" color={selected ? 'text' : 'textSecondary'}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // F5.3: dos títulos de texto, el elegido en negro y el otro en gris, como
  // el selector de feeds de Instagram. Sin píldora ni relleno verde.
  group: {
    flexDirection: 'row',
    gap: spacing.lg,
    alignSelf: 'flex-start',
  },
  option: {
    paddingVertical: spacing.xs,
  },
  optionSelected: {
    borderBottomWidth: 0,
  },
});
