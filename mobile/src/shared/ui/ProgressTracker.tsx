import { type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { radius, space, useColors } from "../theme";
import { Row } from "./layout";
import { IconCheckThick } from "./solar-icons";
import { Text } from "./Text";

export type TrackerStep = {
  id: string;
  label: string;
  state: "done" | "active" | "todo";
  trailing?: ReactNode;
  children?: ReactNode;
  onPress?: () => void;
};

const CIRCLE = 20;

/** Montage ProgressTracker 세로형. */
export function ProgressTracker({ steps }: { steps: TrackerStep[] }) {
  const c = useColors();

  return (
    <View>
      {steps.map((step, i) => {
        const last = i === steps.length - 1;
        const reached = step.state !== "todo";

        return (
          <Row key={step.id} gap="4xl" style={styles.item}>
            <View style={styles.rail}>
              <View
                style={[
                  styles.circle,
                  { backgroundColor: reached ? c.brandFill : c.fillStrong },
                ]}
              >
                {step.state === "done" ? (
                  <IconCheckThick size={14} color={c.onColor} />
                ) : (
                  <Text variant="caption1" weight="bold" color="onColor">
                    {i + 1}
                  </Text>
                )}
              </View>
              {last ? null : (
                <View
                  style={[
                    styles.line,
                    {
                      backgroundColor:
                        step.state === "done" ? c.brandFill : c.linePrimary,
                    },
                  ]}
                />
              )}
            </View>
            <Pressable
              disabled={!step.onPress}
              // 누를 수 없는 줄은 묶지 않는다. 묶으면 안에 든 단추(「비상금 정하기」 등)를 따로 누를 수 없다.
              accessible={!!step.onPress}
              accessibilityRole={step.onPress ? "button" : undefined}
              onPress={step.onPress}
              style={[styles.body, !last && styles.gapBelow]}
            >
              <Row between gap="md" style={styles.label}>
                <Text
                  variant="label2"
                  weight="bold"
                  color={step.state === "active" ? "ink" : "inkMuted"}
                  numberOfLines={1}
                  style={styles.grow}
                >
                  {step.label}
                </Text>
                {step.trailing}
              </Row>
              {step.children}
            </Pressable>
          </Row>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  item: { alignItems: "stretch" },
  rail: { width: CIRCLE, alignItems: "center" },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  line: { flex: 1, width: 1 },
  body: { flex: 1, minWidth: 0 },
  gapBelow: { paddingBottom: space["4xl"] },
  label: { minHeight: CIRCLE, marginBottom: space.xl },
  grow: { flex: 1 },
});
