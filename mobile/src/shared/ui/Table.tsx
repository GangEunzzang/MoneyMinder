import { StyleSheet, View } from "react-native";

import { radius, space, useColors } from "../theme";
import { Text } from "./Text";

/** Montage Table. 첫 열만 폭을 정하고 나머지는 남는 폭을 똑같이 나눈다. */
export function Table({
  head,
  rows,
  firstWidth,
  dense = false,
}: {
  head: string[];
  rows: string[][];
  firstWidth: number;
  /** 칸이 넷 이상이면 글자 · 여백을 줄인다. */
  dense?: boolean;
}) {
  const c = useColors();
  const widthOf = (i: number) =>
    i === 0 ? { width: firstWidth } : styles.grow;

  return (
    <View style={[styles.wrap, { borderColor: c.lineOpaque }]}>
      <View>
        <View
          style={[
            styles.row,
            { backgroundColor: c.fillSoft, borderColor: c.lineOpaque },
          ]}
        >
          {head.map((h, i) => (
            <View key={h || "head"} style={[styles.headCell, dense && styles.denseCell, widthOf(i)]}>
              <Text variant="label2" weight="bold" color="inkSoft">
                {h}
              </Text>
            </View>
          ))}
          <View style={dense ? styles.denseTail : styles.tail} />
        </View>
        {rows.map((row, r) => (
          <View
            key={row[0]}
            style={[
              styles.row,
              { borderColor: c.lineOpaque },
              r === rows.length - 1 && styles.last,
            ]}
          >
            {row.map((cell, i) => (
              <View key={head[i] || "head"} style={[styles.cell, dense && styles.denseCell, widthOf(i)]}>
                <Text
                  variant={i === 0 ? "label2" : dense ? "label1" : "body1"}
                  weight={i === 0 ? "bold" : "regular"}
                  color={i === 0 ? "inkSoft" : "ink"}
                >
                  {cell}
                </Text>
              </View>
            ))}
            <View style={dense ? styles.denseTail : styles.tail} />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, borderWidth: 1, overflow: "hidden" },
  row: { flexDirection: "row", borderBottomWidth: 1 },
  last: { borderBottomWidth: 0 },
  headCell: {
    minHeight: 44,
    justifyContent: "center",
    paddingVertical: space.md,
    paddingLeft: space["4xl"],
  },
  cell: {
    minHeight: 44,
    justifyContent: "center",
    paddingVertical: space["3xl"],
    paddingLeft: space["4xl"],
  },
  tail: { width: space["4xl"] },
  denseCell: { paddingLeft: space.xl, paddingVertical: space.xl },
  denseTail: { width: space.xl },
  grow: { flex: 1 },
});
