import { Pressable, StyleSheet, View } from 'react-native';

import { radius, shadow, space, useColors } from '../theme';
import { Text } from './Text';

export type SegmentItem<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  items: readonly SegmentItem<T>[];
  value: T;
  onChange: (next: T) => void;
  width?: number;
};

export function Segmented<T extends string>({ items, value, onChange, width }: Props<T>) {
  const c = useColors();

  return (
    <View style={[styles.track, { backgroundColor: c.fill }, width ? { width } : styles.fill]}>
      {items.map((item) => {
        const selected = item.value === value;

        return (
          <Pressable
            key={item.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(item.value)}
            hitSlop={{ top: 2, bottom: 2 }}
            style={[styles.item, selected && [shadow.card, { backgroundColor: c.surface }]]}
          >
            <Text variant="label1" weight="medium" color={selected ? 'ink' : 'inkMuted'}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', height: 40, padding: space.xs, borderRadius: radius.lg },
  fill: { alignSelf: 'stretch' },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
  },
});
