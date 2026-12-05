import { type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { radius, space, useColors } from "../theme";
import { Text } from "./Text";

export function BottomSheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable
          style={[styles.dimmer, { backgroundColor: c.dimmer }]}
          onPress={onClose}
        >
          <Pressable
            style={[
              styles.sheet,
              {
                backgroundColor: c.surface,
                paddingBottom: insets.bottom + space["4xl"],
              },
            ]}
            onPress={() => {}}
          >
            <View style={styles.grabber}>
              <View
                style={[styles.handle, { backgroundColor: c.fillStrong }]}
              />
            </View>
            {title ? (
              <Text variant="heading2" weight="bold" style={styles.title}>
                {title}
              </Text>
            ) : null}
            {children}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dimmer: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    paddingHorizontal: space["5xl"],
    borderTopLeftRadius: radius["6xl"],
    borderTopRightRadius: radius["6xl"],
  },
  grabber: { alignItems: "center", paddingVertical: 7 },
  handle: { width: 40, height: 5, borderRadius: radius.pill },
  title: { paddingTop: space.xl, paddingBottom: space.md },
});
