import { StyleSheet, View } from "react-native";

import { type ColorName, radius, space, useColors } from "../theme";
import { Row, Stack } from "./layout";
import {
  IconCircleCheckFill,
  IconCircleCloseFill,
  IconInfoFill,
  IconWarningFill,
} from "./montage-icons";
import { Text } from "./Text";

const VARIANT = {
  info: { tint: "brandFill", icon: "brand", Icon: IconInfoFill },
  positive: { tint: "positive", icon: "positive", Icon: IconCircleCheckFill },
  cautionary: { tint: "caution", icon: "caution", Icon: IconWarningFill },
  negative: { tint: "negative", icon: "negative", Icon: IconCircleCloseFill },
} as const satisfies Record<
  string,
  { tint: ColorName; icon: ColorName; Icon: unknown }
>;

/** Montage SectionMessage. 화면 안에서 꼭 읽어야 하는 안내 한 덩어리. */
export function SectionMessage({
  variant = "info",
  title,
  description,
}: {
  variant?: keyof typeof VARIANT;
  title: string;
  description?: string;
}) {
  const c = useColors();
  const v = VARIANT[variant];

  return (
    <View style={[styles.wrap, { backgroundColor: c.bg }]}>
      <View
        style={[
          StyleSheet.absoluteFill,
          styles.tint,
          { backgroundColor: c[v.tint] },
        ]}
      />
      <Row gap="md" style={styles.row}>
        <View style={styles.icon}>
          <v.Icon size={20} color={c[v.icon]} />
        </View>
        <Stack gap="xs" style={styles.text}>
          <Text variant="body2" weight="medium">
            {title}
          </Text>
          {description ? (
            <Text variant="label1Reading" color="inkSoft">
              {description}
            </Text>
          ) : null}
        </Stack>
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, overflow: "hidden" },
  tint: { opacity: 0.05 },
  row: { alignItems: "flex-start", padding: space.xl },
  icon: { paddingVertical: 1 },
  text: { flex: 1, minWidth: 0 },
});
