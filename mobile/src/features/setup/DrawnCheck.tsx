import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Reanimated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { radius, space, useColors } from "@/shared/theme";

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const LENGTH = 21;

/** 체크가 그려지는 완료 표시. */
export function DrawnCheck() {
  const c = useColors();
  const drawn = useSharedValue(0);

  useEffect(() => {
    drawn.set(
      withDelay(
        200,
        withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }),
      ),
    );
  }, [drawn]);

  const path = useAnimatedProps(() => ({
    strokeDashoffset: LENGTH * (1 - drawn.get()),
  }));

  return (
    <View style={[styles.circle, { backgroundColor: c.brandFill }]}>
      <Svg width={32} height={32} viewBox="0 0 24 24">
        <AnimatedPath
          animatedProps={path}
          fill="none"
          stroke={c.onColor}
          strokeDasharray={LENGTH}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2.5}
          d="M5 13L9 17L19 7"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: space.md,
  },
});
