import { Stack } from "expo-router";

/** iOS 26 은 화면 어디서든 뒤로 밀기가 걸려 슬라이더를 끌면 화면이 닫힌다. 가장자리에서만 받게 한다. */
export function EdgeBackOnly() {
  return <Stack.Screen options={{ fullScreenGestureEnabled: false }} />;
}
