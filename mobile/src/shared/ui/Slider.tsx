import { useRef, useState } from "react";
import { type GestureResponderEvent, StyleSheet, View } from "react-native";

import { radius, space, useColors } from "../theme";

const THUMB = 20;
const TRACK = 4;

/** Montage Slider (단일 값). */
export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  accessibilityLabel,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (next: number) => void;
  accessibilityLabel?: string;
}) {
  const c = useColors();
  const track = useRef<View>(null);
  const box = useRef({ left: 0, width: 1 });
  const [width, setWidth] = useState(0);

  // 단에 맞춘 값이 범위를 넘지 않게 한다. max 가 단의 배수가 아니면 반올림이 max 를 넘는다.
  const snap = (raw: number) => {
    const stepped = Math.round(raw / step) * step;

    return Math.max(min, Math.min(stepped > max ? stepped - step : stepped, max));
  };

  const move = (pageX: number) => {
    const ratio = Math.max(
      0,
      Math.min(1, (pageX - box.current.left) / box.current.width),
    );
    const next = snap(min + ratio * (max - min));
    if (next !== value) onChange(next);
  };
  const grant = (e: GestureResponderEvent) => {
    const pageX = e.nativeEvent.pageX;
    track.current?.measureInWindow((left, _top, w) => {
      box.current = { left, width: w || 1 };
      move(pageX);
    });
  };

  const shown = Math.max(min, Math.min(value, max));
  const ratio = max > min ? (shown - min) / (max - min) : 0;
  const left = ratio * Math.max(0, width - THUMB);

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min, max, now: shown }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => {
        const next = snap(
          shown + (e.nativeEvent.actionName === "increment" ? step : -step),
        );
        if (next !== value) onChange(next);
      }}
      style={styles.wrap}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={grant}
      onResponderMove={(e) => move(e.nativeEvent.pageX)}
    >
      <View
        ref={track}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={styles.area}
      >
        <View style={[styles.track, { backgroundColor: c.fillStrong }]}>
          <View
            style={[
              styles.range,
              { width: left + THUMB / 2, backgroundColor: c.brandFill },
            ]}
          />
        </View>
        <View
          style={[
            styles.thumb,
            { left, backgroundColor: c.brandFill, borderColor: c.bg },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingVertical: space.md },
  area: { height: THUMB, justifyContent: "center" },
  track: { height: TRACK, borderRadius: radius.pill, overflow: "hidden" },
  range: { height: TRACK },
  thumb: {
    position: "absolute",
    top: -2,
    width: THUMB + 4,
    height: THUMB + 4,
    marginLeft: -2,
    borderRadius: radius.pill,
    borderWidth: 2,
  },
});
