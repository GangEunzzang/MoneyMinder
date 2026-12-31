import { type ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Reanimated from "react-native-reanimated";

import { screenPadding, space, useColors } from "@/shared/theme";
import { ActionArea, Stack, Text } from "@/shared/ui";

import { enterStep } from "./motion";

/** 셋업 단계의 공통 틀. 내용만 미끄러져 들어오고 아래 단추는 제자리에 있다. */
export function SetupFrame({
  from,
  top,
  title,
  body,
  footer,
  children,
  fixed,
}: {
  from: 1 | -1;
  /** 제목 위에 놓는 그림. */
  top?: ReactNode;
  title: string;
  body: string;
  footer: ReactNode;
  children: ReactNode;
  /** 숫자판처럼 화면 아래에 붙는 것이 있으면 스크롤하지 않는다. */
  fixed?: boolean;
}) {
  const c = useColors();
  const head = (
    <Stack gap="md" style={styles.head}>
      {top}
      <Text variant="heading1" weight="bold" color="inkStrong">
        {title}
      </Text>
      <Text variant="body2Reading" color="inkSoft">
        {body}
      </Text>
    </Stack>
  );

  return (
    <View style={[styles.fill, { backgroundColor: c.bg }]}>
      <Reanimated.View entering={enterStep(from)} style={styles.fill}>
        {fixed ? (
          <View style={styles.fill}>
            <View style={styles.pad}>{head}</View>
            {children}
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
          >
            {head}
            {children}
          </ScrollView>
        )}
      </Reanimated.View>
      <ActionArea>{footer}</ActionArea>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { paddingTop: space["5xl"], paddingBottom: space["5xl"] },
  pad: { paddingHorizontal: screenPadding },
  scroll: { paddingHorizontal: screenPadding, paddingBottom: space["5xl"] },
});
