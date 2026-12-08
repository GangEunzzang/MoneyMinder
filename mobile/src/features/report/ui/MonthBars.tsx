import { Pressable, StyleSheet, View } from "react-native";

import { wonShort } from "@/shared/lib/format";
import { radius, space, useColors } from "@/shared/theme";
import { Row, Text } from "@/shared/ui";

import type { MonthBar } from "../model/report";

const HEIGHT = 96;
const LABEL_GUTTER = 28;

/**
 * 6개월 막대. 고른 달만 진하고 나머지는 한 가지 회색이다 — 달마다 색이 다르면 비교가 아니라 장식이 된다.
 * 막대를 누르면 그 달로 간다. 첫 기록보다 앞선 달은 막대 없이 이름만 둔다.
 */
export function MonthBars({
  bars,
  average,
  onPick,
}: {
  bars: readonly MonthBar[];
  average: number | null;
  onPick: (ym: string) => void;
}) {
  const c = useColors();
  const peak = Math.max(...bars.map((b) => b.expense), average ?? 0, 1);
  const lineAt = average != null ? (average / peak) * HEIGHT : null;

  return (
    <View style={styles.wrap}>
      <View style={styles.plot}>
        {lineAt != null ? (
          <View
            pointerEvents="none"
            style={[styles.line, { top: HEIGHT - lineAt - space.sm }]}
          >
            <View style={styles.dashClip}>
              <View style={[styles.dash, { borderColor: c.inkFaint }]} />
            </View>
            <Text variant="caption2" color="inkMuted" style={styles.lineLabel}>
              평균
            </Text>
          </View>
        ) : null}
        <Row style={styles.cols}>
          {bars.map((b) => {
            const month = `${Number(b.ym.slice(5))}월`;

            return (
              <Pressable
                key={b.ym}
                style={styles.col}
                disabled={b.beforeStart}
                accessibilityRole="button"
                accessibilityState={{
                  selected: b.selected,
                  disabled: b.beforeStart,
                }}
                accessibilityLabel={
                  b.beforeStart
                    ? `${month} 기록 없음`
                    : `${month} ${wonShort(b.expense)} 썼어요`
                }
                onPress={() => onPick(b.ym)}
              >
                <View style={styles.track}>
                  {b.beforeStart ? null : (
                    <View
                      style={[
                        styles.bar,
                        {
                          height: Math.max(3, (b.expense / peak) * HEIGHT),
                          backgroundColor: b.selected ? c.ink : c.fillStrong,
                        },
                      ]}
                    />
                  )}
                </View>
                <Text
                  variant="caption2"
                  weight={b.selected ? "bold" : "regular"}
                  color={b.selected ? "ink" : "inkFaint"}
                >
                  {month}
                </Text>
              </Pressable>
            );
          })}
        </Row>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: space["2xl"] },
  plot: { paddingRight: LABEL_GUTTER },
  cols: { alignItems: "flex-end" },
  col: { flex: 1, alignItems: "center", gap: space.md },
  track: {
    height: HEIGHT,
    width: "100%",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  bar: { width: 22, borderRadius: radius.xs },
  line: {
    position: "absolute",
    left: 0,
    right: 0,
    height: space.sm * 2,
    flexDirection: "row",
    alignItems: "center",
  },
  dashClip: { flex: 1, height: 1, overflow: "hidden" },
  dash: { height: 2, borderWidth: 1, borderStyle: "dashed", borderRadius: radius.xs },
  lineLabel: { width: LABEL_GUTTER, textAlign: "right" },
});
