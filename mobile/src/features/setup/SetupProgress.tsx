import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Reanimated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { radius, screenPadding, space, useColors } from "@/shared/theme";
import {
  IconButton,
  IconChevronLeft,
  NumText,
  Row,
  Text,
  TextButton,
} from "@/shared/ui";

function Segment({ on }: { on: boolean }) {
  const c = useColors();
  const fill = useSharedValue(on ? 1 : 0);

  useEffect(() => {
    fill.set(
      withTiming(on ? 1 : 0, {
        duration: 360,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [on, fill]);

  const style = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }));

  return (
    <View style={[styles.track, { backgroundColor: c.fill }]}>
      <Reanimated.View
        style={[styles.fill, { backgroundColor: c.brandFill }, style]}
      />
    </View>
  );
}

/** 단계가 바뀌어도 그대로 남아 있어야 막대가 이어서 찬다. */
export function SetupProgress({
  names,
  step,
  onBack,
  onSkip,
}: {
  names: readonly string[];
  step: number;
  onBack?: () => void;
  onSkip?: () => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const done = step > names.length;

  return (
    <View style={{ paddingTop: insets.top, backgroundColor: c.bg }}>
      <Row style={styles.bar}>
        <View style={styles.side}>
          {onBack ? (
            <IconButton label="뒤로" onPress={onBack}>
              <IconChevronLeft size={24} color={c.ink} />
            </IconButton>
          ) : null}
        </View>
        {done ? null : (
          <View
            accessible
            accessibilityLabel={`${names.length}단계 중 ${step}단계, ${names[step - 1]}`}
            style={styles.now}
          >
            <Text variant="label1" weight="bold" color="ink">
              {names[step - 1]}
            </Text>
            <NumText variant="label1" weight="bold" color="brand">
              {step}
              <NumText variant="label1" weight="medium" color="inkMuted">
                {`/${names.length}`}
              </NumText>
            </NumText>
          </View>
        )}
        <View style={[styles.side, styles.right]}>
          {onSkip ? (
            <TextButton
              label="건너뛰기"
              size="small"
              color="inkMuted"
              onPress={onSkip}
            />
          ) : null}
        </View>
      </Row>
      <Row gap="sm" style={styles.segments}>
        {names.map((name, i) => (
          <Segment key={name} on={i < step} />
        ))}
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { minHeight: 52, paddingHorizontal: space.xl },
  side: { width: 72, alignItems: "flex-start" },
  right: { alignItems: "flex-end", paddingRight: space.md },
  now: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    gap: space.sm,
  },
  segments: { paddingHorizontal: screenPadding },
  track: {
    flex: 1,
    height: space.xs,
    borderRadius: radius.pill,
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: radius.pill },
});
