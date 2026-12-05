import { StyleSheet, View } from "react-native";

import { type ColorName, radius, space, useColors } from "@/shared/theme";
import { Row } from "@/shared/ui";

export function SliceBar({
  slices,
}: {
  slices: { id: string; ratio: number; color: ColorName }[];
}) {
  const c = useColors();

  return (
    <Row gap="xxs" style={styles.bar}>
      {slices.map((s) => (
        <View
          key={s.id}
          style={[styles.slice, { flex: s.ratio, backgroundColor: c[s.color] }]}
        />
      ))}
    </Row>
  );
}

export function SliceDot({ color }: { color: ColorName }) {
  const c = useColors();

  return <View style={[styles.dot, { backgroundColor: c[color] }]} />;
}

const styles = StyleSheet.create({
  bar: { borderRadius: radius.pill, overflow: "hidden" },
  slice: { height: space.md },
  dot: { width: space.md, height: space.md, borderRadius: radius.pill },
});
