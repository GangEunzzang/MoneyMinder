import { type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { radius, space, useColors } from '../theme';
import { PressOverlay } from './interaction';
import { Text } from './Text';

export function Chip({
  label,
  selected,
  onPress,
  icon,
  trailing,
  accessibilityLabel,
}: {
  label?: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: ReactNode;
  trailing?: ReactNode;
  accessibilityLabel?: string;
}) {
  const c = useColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: selected ? c.brandSoft : c.fillSoft }]}
    >
      {({ pressed }) => (
        <>
          <PressOverlay
            pressed={pressed}
            strength={selected ? 'normal' : 'light'}
            color={selected ? c.brand : c.ink}
          />
          {icon}
          {label ? (
            <Text
              variant="label2"
              weight="medium"
              color={selected ? 'brand' : 'ink'}
              style={styles.label}
            >
              {label}
            </Text>
          ) : null}
          {trailing}
        </>
      )}
    </Pressable>
  );
}

export function PayChip(props: {
  label?: string;
  icon: ReactNode;
  selected?: boolean;
  onPress?: () => void;
}) {
  return <Chip {...props} />;
}

export function ChipRow<T extends string>({
  items,
  value,
  onChange,
}: {
  items: readonly T[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {items.map((item) => (
        <Chip key={item} label={item} selected={item === value} onPress={() => onChange(item)} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    minWidth: 36,
    gap: space.xxs,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  label: { paddingHorizontal: space.xxs },
  row: { gap: space.md },
});
