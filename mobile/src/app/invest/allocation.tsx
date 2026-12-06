import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";

import {
  manwon,
  EdgeBackOnly,
  EMERGENCY_SLICE,
  room,
  SliceBar,
  sliceColor,
  SliceDot,
  useInvest,
} from "@/features/invest";
import { won } from "@/shared/lib/format";
import { screenPadding, space } from "@/shared/theme";
import {
  ActionArea,
  Button,
  Note,
  NumText,
  Row,
  ScreenHeader,
  SectionMessage,
  SettingRow,
  Slider,
  Stack,
  Summary,
  Text,
} from "@/shared/ui";

export default function AllocationScreen() {
  const { plan, surplus, savePlan } = useInvest();
  const average = surplus?.average ?? 0;
  const cap = Math.max(average, 100000);
  // 고친 금액만 들고 있는다. 목록을 통째로 복사하면 다른 화면에서 넣은 종류가 저장 때 사라진다.
  const [edits, setEdits] = useState<Record<string, number>>({});
  const draft = plan.allocation.map((s) => ({
    ...s,
    amount: edits[s.id] ?? s.amount,
  }));
  const { budget, total, left, over } = room(average, draft);

  const change = (id: string, amount: number) =>
    setEdits((prev) => ({ ...prev, [id]: amount }));

  return (
    <>
      <EdgeBackOnly />
      <ScreenHeader title="내 배분" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Summary
          label={
            over > 0 ? "남는 돈보다 많이 정했어요" : "아직 정하지 않은 돈"
          }
          value={won(over > 0 ? over : left)}
          color={over > 0 ? "negative" : undefined}
          caption={`매달 남는 돈 ${manwon(budget)} 중 ${manwon(total)}`}
        >
          <SliceBar
            slices={[
              ...draft.map((s, i) => ({
                id: s.id,
                ratio: s.amount,
                color: sliceColor(i),
              })),
              { id: "rest", ratio: left, color: "fill" as const },
            ]}
          />
        </Summary>

        <Stack gap="5xl">
          {draft.map((s, i) => (
            <Stack key={s.id} gap="md">
              <Row between gap="xl">
                <Row gap="md">
                  <SliceDot color={sliceColor(i)} />
                  <Text variant="body2" weight="medium">
                    {s.label}
                  </Text>
                </Row>
                <NumText variant="body2" weight="bold">
                  {manwon(s.amount)}
                </NumText>
              </Row>
              <Slider
                value={Math.min(s.amount, cap)}
                min={0}
                max={cap}
                step={10000}
                onChange={(v) => change(s.id, v)}
                accessibilityLabel={`${s.label} 금액`}
              />
            </Stack>
          ))}
        </Stack>

        {over > 0 ? (
          <Stack style={styles.message}>
            <SectionMessage
              variant="negative"
              title={`${manwon(over)}을 줄여야 해요`}
              description="매달 남는 돈 안에서만 나눌 수 있어요"
            />
          </Stack>
        ) : budget === 0 ? (
          <Stack style={styles.message}>
            <SectionMessage
              title="아직 나눌 돈이 없어요"
              description="매달 남는 돈이 생기면 여기서 나눌 수 있어요"
            />
          </Stack>
        ) : null}

        <Stack style={styles.add}>
          <SettingRow
            label="다른 종류 넣기"
            onPress={() => router.push("/invest/types")}
          />
        </Stack>

        <Note>
          여기서 정한 금액은 계획이에요. 실제 이체는 각 금융회사 앱에서 해요.
        </Note>
      </ScrollView>

      <ActionArea>
        <Button
          label="저장"
          disabled={over > 0}
          onPress={() => {
            void savePlan({
              allocation: draft.filter(
                (s) => s.amount > 0 || s.id === EMERGENCY_SLICE,
              ),
            });
            router.back();
          }}
        />
      </ActionArea>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space["5xl"] },
  message: { paddingTop: space["4xl"] },
  add: { paddingTop: space["4xl"] },
});
