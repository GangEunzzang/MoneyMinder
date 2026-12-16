import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Reanimated, {
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { radius, space, useColors } from '../theme';
import { Row, Stack } from './layout';
import { Text } from './Text';

const TRACK = 52;
const THUMB = 24;
const TRAVEL = TRACK - THUMB - space.xs * 2;
const SWAP = { duration: 300, dampingRatio: 1 };
const COLOR_MS = 200;
const COLOR_REDUCED_MS = 150;

export function Toggle({ on, onChange }: { on: boolean; onChange?: (next: boolean) => void }) {
  const c = useColors();
  const reduced = useReducedMotion();
  const thumb = useSharedValue(on ? 1 : 0);
  const tint = useSharedValue(on ? 1 : 0);

  useEffect(() => {
    const target = on ? 1 : 0;
    thumb.set(reduced ? target : withSpring(target, SWAP));
    tint.set(withTiming(target, { duration: reduced ? COLOR_REDUCED_MS : COLOR_MS }));
  }, [on, reduced, thumb, tint]);

  const off = c.fillStrong;
  const lit = c.brandFill;
  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(tint.get(), [0, 1], [off, lit]),
  }));
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: thumb.get() * TRAVEL }] }));

  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} onPress={() => onChange?.(!on)}>
      <Reanimated.View style={[styles.track, trackStyle]}>
        <Reanimated.View style={[styles.thumb, { backgroundColor: c.onColor }, thumbStyle]} />
      </Reanimated.View>
    </Pressable>
  );
}

export function ToggleRow({
  label,
  hint,
  on,
  onChange,
  divider,
}: {
  label: string;
  hint?: string;
  on: boolean;
  onChange?: (next: boolean) => void;
  divider?: boolean;
}) {
  return (
    <Row gap="xl" py="xl" divider={divider}>
      <Stack style={styles.mid}>
        <Text variant="body2" weight="medium">
          {label}
        </Text>
        {hint ? (
          <Text variant="label2" color="inkMuted">
            {hint}
          </Text>
        ) : null}
      </Stack>
      <Toggle on={on} onChange={onChange} />
    </Row>
  );
}

const styles = StyleSheet.create({
  track: { width: TRACK, height: 32, padding: space.xs, borderRadius: radius.pill, justifyContent: 'center' },
  thumb: { width: THUMB, height: THUMB, borderRadius: radius.pill },
  mid: { flex: 1, minWidth: 0 },
});
