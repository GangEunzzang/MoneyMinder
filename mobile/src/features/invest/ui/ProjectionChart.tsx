import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Line, Path } from "react-native-svg";

import { space, useColors } from "@/shared/theme";
import { NumText, Row } from "@/shared/ui";

const H = 132;
const PAD = 2;

type Series = { principal: number[]; low: number[]; high: number[] };

function line(
  values: number[],
  x: (i: number) => number,
  y: (v: number) => number,
) {
  return values
    .map((v, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(v)}`)
    .join(" ");
}

/** 넣은 돈(점선)과 가정 범위(띠). 한 점 예측을 그리지 않는다. */
export function ProjectionChart({
  series,
  labels,
}: {
  series: Series;
  labels: string[];
}) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const n = series.principal.length;
  const top = Math.max(...series.high, ...series.principal) || 1;
  const x = (i: number) => PAD + (i / Math.max(1, n - 1)) * (width - PAD * 2);
  const y = (v: number) => H - PAD - (v / top) * (H - PAD * 2);
  const band = `${line(series.high, x, y)} ${series.low
    .map((v, i) => `L${x(n - 1 - i)},${y(series.low[n - 1 - i])}`)
    .join(" ")} Z`;

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={H}>
          <Line
            x1={0}
            y1={H - 1}
            x2={width}
            y2={H - 1}
            stroke={c.line}
            strokeWidth={1}
          />
          <Path d={band} fill={c.brandFill} fillOpacity={0.16} />
          <Path
            d={line(series.high, x, y)}
            stroke={c.brandFill}
            strokeWidth={1.5}
            fill="none"
          />
          <Path
            d={line(series.principal, x, y)}
            stroke={c.inkMuted}
            strokeWidth={1.5}
            strokeDasharray="4 4"
            fill="none"
          />
        </Svg>
      ) : (
        <View style={styles.blank} />
      )}
      <Row between style={styles.axis}>
        {labels.map((label) => (
          <NumText key={label} variant="caption1" color="inkMuted">
            {label}
          </NumText>
        ))}
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  blank: { height: H },
  axis: { paddingTop: space.sm },
});
