import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, space, useColors } from '../theme';
import { IconCircleCheckFill } from './solar-icons';
import { Text } from './Text';

export function Toast({
  message,
  offset = 0,
  action,
}: {
  message: string;
  offset?: number;
  action?: { label: string; onPress: () => void };
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [enter] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 200, useNativeDriver: true }).start();
  }, [enter]);

  return (
    <Animated.View
      pointerEvents={action ? 'box-none' : 'none'}
      accessibilityRole="alert"
      style={[
        styles.toast,
        { bottom: insets.bottom + space['4xl'] + offset, backgroundColor: c.toast, opacity: enter },
      ]}
    >
      <IconCircleCheckFill size={20} color={c.positive} />
      <Text variant="body2" weight="bold" color="onColorHigh" style={styles.message}>
        {message}
      </Text>
      {action ? (
        <Pressable accessibilityRole="button" hitSlop={10} onPress={action.onPress}>
          <Text variant="body2" weight="bold" color="onColor">
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: space['4xl'],
    right: space['4xl'],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 11,
    paddingHorizontal: space['3xl'],
    borderRadius: radius.lg,
  },
  message: { flex: 1, paddingVertical: 5, paddingHorizontal: space.xxs },
});
