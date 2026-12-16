import { type ReactNode, useEffect, useState } from "react";
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { radius, space, useColors } from "../theme";
import { IconButton } from "./Button";
import { IconClose } from "./solar-icons";
import { Text } from "./Text";

const OPEN_MS = 260;
const CLOSE_MS = 200;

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
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const [progress] = useState(() => new Animated.Value(0));
  const [sheetHeight, setSheetHeight] = useState(0);

  // 닫히는 동안에는 열려 있던 내용을 그대로 그린다. 부모가 닫자마자 고른 값을 비우면 제목 · 금액이 미끄러지며 바뀌어 보인다.
  const [shown, setShown] = useState({ title, children });
  if (visible && (shown.title !== title || shown.children !== children)) {
    setShown({ title, children });
  }

  if (visible && !mounted) setMounted(true);
  const content = visible ? { title, children } : shown;

  useEffect(() => {
    if (!mounted || (visible && !sheetHeight)) return;

    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: visible ? OPEN_MS : CLOSE_MS,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
  }, [visible, mounted, progress, sheetHeight]);

  // 창 높이만큼 내리면 ease-out 의 빠른 앞부분이 화면 밖에서 지나가 시트가 늦게 뜬다. 열 때는 시트 높이만큼만 올린다.
  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [visible && sheetHeight ? sheetHeight : height, 0],
  });

  return (
    // 모달 자체는 움직이지 않는다. 통째로 미끄러뜨리면 어두운 바탕까지 같이 내려가 뒤 화면이 줄줄이 드러나 보인다.
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose}>
      {/* 안드로이드도 padding 으로 올린다. 모달 창은 키보드에 맞춰 줄지 않아, 비워 두면 시트가 키보드 밑에 깔린다. */}
      <KeyboardAvoidingView style={styles.fill} behavior="padding">
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.dimmer, opacity: progress }]}>
          <Pressable
            style={styles.fill}
            accessibilityRole="button"
            accessibilityLabel="닫기"
            onPress={visible ? onClose : undefined}
          />
        </Animated.View>
        <View style={styles.bottom} pointerEvents="box-none">
          <Animated.View
            accessibilityViewIsModal
            onAccessibilityEscape={onClose}
            onLayout={(e) => setSheetHeight(e.nativeEvent.layout.height)}
            style={[
              styles.sheet,
              {
                backgroundColor: c.surface,
                paddingBottom: insets.bottom + space["4xl"],
                transform: [{ translateY }],
              },
            ]}
          >
            <View style={styles.head}>
              <Text variant="heading2" weight="bold" style={styles.title} numberOfLines={1}>
                {content.title ?? ""}
              </Text>
              <IconButton label="닫기" onPress={visible ? onClose : undefined}>
                <IconClose size={24} color={c.ink} />
              </IconButton>
            </View>
            {content.children}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bottom: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    paddingHorizontal: space["5xl"],
    borderTopLeftRadius: radius["6xl"],
    borderTopRightRadius: radius["6xl"],
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingTop: space["4xl"],
    paddingBottom: space.xl,
    marginRight: -space.md,
  },
  title: { flex: 1 },
});
