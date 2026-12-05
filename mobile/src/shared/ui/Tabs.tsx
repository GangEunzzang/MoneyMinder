import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { space, useColors } from "../theme";
import { Text } from "./Text";

export type TabItem<T extends string> = { value: T; label: string };

/** Montage Tab (size small · resize hug). 좌우 여백을 가진 부모 안에서 쓴다. */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
}: {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (next: T) => void;
}) {
  const c = useColors();

  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list}
      >
        {items.map((item) => {
          const selected = item.value === value;

          return (
            <Pressable
              key={item.value}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => onChange(item.value)}
              style={styles.item}
            >
              <Text
                variant="body2"
                weight="bold"
                color={selected ? "inkStrong" : "inkFaint"}
              >
                {item.label}
              </Text>
              {selected ? (
                <View
                  style={[styles.indicator, { backgroundColor: c.inkStrong }]}
                />
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={[styles.line, { backgroundColor: c.line }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space["5xl"] },
  item: { height: 40, justifyContent: "center" },
  indicator: { position: "absolute", left: 0, right: 0, bottom: 0, height: 2 },
  line: { height: 1, marginTop: -1, zIndex: -1 },
});
