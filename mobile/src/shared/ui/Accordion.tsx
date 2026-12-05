import { type ReactNode, useState } from "react";
import { LayoutAnimation, Pressable, StyleSheet, View } from "react-native";

import { radius, space, useColors } from "../theme";
import { PressOverlay } from "./interaction";
import { Row } from "./layout";
import { IconChevronDownSmall } from "./montage-icons";
import { Text } from "./Text";

/** Montage Accordion. 본문이 글자뿐이면 `description`, 아니면 children. */
export function Accordion({
  title,
  description,
  children,
  divider,
  defaultExpanded = false,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
  divider?: boolean;
  defaultExpanded?: boolean;
}) {
  const c = useColors();
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <View style={divider ? [styles.divider, { borderTopColor: c.line }] : null}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setExpanded((v) => !v);
        }}
      >
        {({ pressed }) => (
          <>
            <PressOverlay
              pressed={pressed}
              strength="light"
              radius={radius.lg}
              bleed={space.xl}
            />
            <Row gap="xl" style={styles.summary}>
              <Text variant="body2" weight="bold" style={styles.title}>
                {title}
              </Text>
              <View style={expanded ? styles.flipped : null}>
                <IconChevronDownSmall size={20} color={c.ink} />
              </View>
            </Row>
          </>
        )}
      </Pressable>
      {expanded ? (
        <View style={styles.details}>
          {description ? (
            <Text variant="label1Reading" color="inkSoft">
              {description}
            </Text>
          ) : null}
          {children}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  divider: { borderTopWidth: 1 },
  summary: { minHeight: 24, paddingVertical: space["3xl"] },
  title: { flex: 1 },
  flipped: { transform: [{ rotate: "180deg" }] },
  details: { paddingBottom: space["3xl"] },
});
