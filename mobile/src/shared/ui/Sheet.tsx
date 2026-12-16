import { type ReactNode, useEffect, useState } from "react";
import {
  Animated,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import Reanimated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { radius, space, useColors } from "../theme";
import { IconButton } from "./Button";
import { IconClose } from "./solar-icons";
import { Text } from "./Text";

const OPEN_MS = 260;
const CLOSE_MS = 160;

// 키보드 위치를 UI 스레드에서 매 프레임 따라간다. 키보드가 덮는 아래 안전 영역만큼은 키보드 뒤로 내려 둔다.
function KeyboardLiftIOS({ hiddenBottom, children }: { hiddenBottom: number; children: ReactNode }) {
  const { height, progress } = useReanimatedKeyboardAnimation();
  const lift = useAnimatedStyle(() => ({
    transform: [{ translateY: height.value + progress.value * hiddenBottom }],
  }));

  return (
    <Reanimated.View style={[styles.bottom, lift]} pointerEvents="box-none">
      {children}
    </Reanimated.View>
  );
}

// 안드로이드 모달 창은 키보드에 맞춰 줄지 않아 padding 으로 올린다.
function KeyboardLiftAndroid({ children }: { hiddenBottom: number; children: ReactNode }) {
  return (
    <KeyboardAvoidingView style={styles.bottom} behavior="padding" pointerEvents="box-none">
      {children}
    </KeyboardAvoidingView>
  );
}

const KeyboardLift = Platform.OS === "ios" ? KeyboardLiftIOS : KeyboardLiftAndroid;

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
  const [distance] = useState(() => new Animated.Value(height));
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
    const keyboard = Keyboard.isVisible() ? (Keyboard.metrics()?.height ?? 0) : 0;
    distance.setValue((sheetHeight || height) + (visible ? 0 : keyboard));
    // 모달이 사라질 때까지 키보드가 남아 있다가 한 번에 꺼진다. 시트와 함께 내려가도록 먼저 내린다.
    if (!visible) Keyboard.dismiss();

    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: visible ? OPEN_MS : CLOSE_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
  }, [visible, mounted, progress, distance, sheetHeight, height]);

  // 창 높이만큼 움직이면 빠른 구간이 화면 밖에서 지나가 열고 닫는 게 굼떠 보인다. 시트(+키보드) 높이만큼만 움직인다.
  const translateY = Animated.multiply(Animated.subtract(1, progress), distance);

  return (
    // 모달 자체는 움직이지 않는다. 통째로 미끄러뜨리면 어두운 바탕까지 같이 내려가 뒤 화면이 줄줄이 드러나 보인다.
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.fill}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.dimmer, opacity: progress }]}>
          <Pressable
            style={styles.fill}
            accessibilityRole="button"
            accessibilityLabel="닫기"
            onPress={visible ? onClose : undefined}
          />
        </Animated.View>
        <KeyboardLift hiddenBottom={insets.bottom}>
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
            <View style={[styles.skirt, { height, backgroundColor: c.surface }]} pointerEvents="none" />
          </Animated.View>
        </KeyboardLift>
      </View>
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
  // 키보드의 둥근 위 모서리 틈으로 어두운 바탕 대신 시트가 이어져 보이게 한다.
  skirt: { position: "absolute", top: "100%", left: 0, right: 0 },
});
