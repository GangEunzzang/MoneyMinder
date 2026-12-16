import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { radius, shadow, space, useColors } from '../theme';
import { Text } from './Text';

export type SegmentItem<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  items: readonly SegmentItem<T>[];
  value: T;
  onChange: (next: T) => void;
  width?: number;
};

const INDICATOR = { duration: 400, dampingRatio: 1 };
const INSET = space.xs;

export function Segmented<T extends string>({ items, value, onChange, width }: Props<T>) {
  const c = useColors();
  const reduced = useReducedMotion();
  const [measured, setMeasured] = useState(width ?? 0);
  const index = Math.max(0, items.findIndex((item) => item.value === value));
  const cell = measured > 0 ? (measured - INSET * 2) / items.length : 0;
  const x = useSharedValue(index * cell);

  useEffect(() => {
    const target = index * cell;
    x.set(reduced || cell === 0 ? target : withSpring(target, INDICATOR));
  }, [index, cell, reduced, x]);

  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View
      onLayout={width ? undefined : (e) => setMeasured(e.nativeEvent.layout.width)}
      style={[styles.track, { backgroundColor: c.fill }, width ? { width } : styles.fill]}
    >
      {cell > 0 ? (
        <Reanimated.View
          pointerEvents="none"
          style={[styles.indicator, shadow.card, { width: cell, backgroundColor: c.surface }, slide]}
        />
      ) : null}
      {items.map((item) => {
        const selected = item.value === value;

        return (
          <Pressable
            key={item.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(item.value)}
            hitSlop={{ top: 2, bottom: 2 }}
            style={[styles.item, selected && cell === 0 && [shadow.card, { backgroundColor: c.surface }]]}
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
  track: { flexDirection: 'row', height: 40, padding: INSET, borderRadius: radius.lg },
  fill: { alignSelf: 'stretch' },
  indicator: { position: 'absolute', top: INSET, bottom: INSET, left: INSET, borderRadius: radius.sm },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
  },
});
