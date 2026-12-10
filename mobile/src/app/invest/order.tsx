import { ScrollView, StyleSheet } from "react-native";

import { textOf, useInvestView } from "@/features/invest";
import { screenPadding, space } from "@/shared/theme";
import { Loading, Note, ProgressTracker, ScreenHeader, SectionHeader, Stack } from "@/shared/ui";

export default function OrderScreen() {
  const { invest, ready } = useInvestView();

  if (!ready) {
    return (
      <>
        <ScreenHeader title="돈 굴리는 순서" />
        <Loading label="가계부에서 여유자금을 계산하고 있어요" />
      </>
    );
  }

  const done = ready.order.filter((s) => s.state === "done").length;

  return (
    <>
      <ScreenHeader title="돈 굴리는 순서" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SectionHeader first title="준비가 끝나면 이 순서로" meta={`${done}/${ready.order.length} 단계`} />
        <Stack style={styles.tracker}>
          <ProgressTracker steps={ready.order} />
        </Stack>
        <Note>{textOf(invest.content, "home.order.note")}</Note>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space["6xl"] },
  tracker: { paddingTop: space.md },
});
