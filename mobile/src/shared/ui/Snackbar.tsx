import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';

import { space, radius, useColors } from '../theme';
import { Stack } from './layout';
import { Text } from './Text';

const DURATION_MS = 4000;

/** 흐름을 막지 않는 알림. 버튼 하나까지 실을 수 있고 시간이 지나면 스스로 닫힌다. */
export function Snackbar({
  visible,
  heading,
  description,
  actionLabel,
  onAction,
  onDismiss,
  offset = 0,
}: {
  visible: boolean;
  heading: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
  /** 하단에 떠 있는 버튼·액션 영역을 피해 올릴 높이. */
  offset?: number;
}) {
  const c = useColors();
  const [enter] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!visible) return undefined;

    Animated.timing(enter, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    const timer = setTimeout(onDismiss, DURATION_MS);

    return () => clearTimeout(timer);
    // onDismiss 는 렌더마다 새로 만들어진다. 의존성에 넣으면 타이머가 매번 다시 시작된다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, enter]);

  if (!visible) return null;

  return (
    <Animated.View
      accessibilityRole="alert"
      style={[
        styles.bar,
        { bottom: space['4xl'] + offset, backgroundColor: c.toast, opacity: enter },
      ]}
    >
      <Stack gap="xxs" style={styles.content}>
        <Text variant="body2" weight="bold" color="onColorHigh" numberOfLines={1}>
          {heading}
        </Text>
        {description ? (
          <Text variant="label2" color="onColorHigh" numberOfLines={2}>
            {description}
          </Text>
        ) : null}
      </Stack>
      {actionLabel ? (
        <Pressable accessibilityRole="button" hitSlop={10} onPress={onAction}>
          <Text variant="body2" weight="bold" color="onColor">
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: space['4xl'],
    right: space['4xl'],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xl,
    paddingVertical: 11,
    paddingHorizontal: space['3xl'],
    borderRadius: radius.lg,
  },
  content: { flex: 1, paddingVertical: 5, paddingHorizontal: space.xxs },
});
