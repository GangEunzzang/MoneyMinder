import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";

import {
  EdgeBackOnly,
  EMERGENCY_SLICE,
  emergencyProgress,
  manwon,
  putSlice,
  sliceAmount,
  useInvest,
} from "@/features/invest";
import { percent, won } from "@/shared/lib/format";
import { screenPadding, space } from "@/shared/theme";
import {
  ActionArea,
  Band,
  Button,
  DetailRow,
  FormField,
  ListRow,
  Note,
  NumText,
  ProgressBar,
  ScreenHeader,
  SectionHeader,
  Segmented,
  type SegmentItem,
  Slider,
  Stack,
  Summary,
} from "@/shared/ui";

type Months = "3" | "4" | "5" | "6";

const MONTHS: SegmentItem<Months>[] = [
  { value: "3", label: "3개월" },
  { value: "4", label: "4개월" },
  { value: "5", label: "5개월" },
  { value: "6", label: "6개월" },
];

export default function EmergencyScreen() {
  const { plan, surplus, savePlan } = useInvest();
  const expense = surplus?.expense ?? 0;
  const cap = Math.max(surplus?.average ?? 0, 100000);
  const [months, setMonths] = useState(String(plan.emergencyMonths) as Months);
  const [monthly, setMonthly] = useState(
    Math.min(cap, sliceAmount(plan.allocation, EMERGENCY_SLICE)),
  );
  const [emergencySaved, setSaved] = useState(plan.emergencySaved);
  const {
    target,
    left,
    monthsToFill: eta,
  } = emergencyProgress({
    expense,
    months: Number(months),
    saved: emergencySaved,
    monthly,
  });

  return (
    <>
      <EdgeBackOnly />
      <ScreenHeader title="비상금" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Summary
          label="남은 금액"
          value={won(left)}
          caption={`목표 ${manwon(target)} 중 ${manwon(emergencySaved)} · ${percent(emergencySaved, target)}%`}
        >
          <ProgressBar
            value={target > 0 ? emergencySaved / target : 0}
            height={space.xs}
          />
        </Summary>

        <Stack gap="5xl" style={styles.form}>
          <FormField label="몇 달치 생활비를 둘까요">
            <Segmented items={MONTHS} value={months} onChange={setMonths} />
          </FormField>
          <FormField
            label="지금까지 모은 돈"
            trailing={
              <NumText variant="label1" weight="bold" color="brand">
                {manwon(emergencySaved)}
              </NumText>
            }
          >
            <Slider
              value={Math.min(emergencySaved, Math.max(target, 100000))}
              min={0}
              max={Math.max(target, 100000)}
              step={100000}
              onChange={setSaved}
              accessibilityLabel="지금까지 모은 돈"
            />
          </FormField>
          <FormField
            label="매달 넣는 돈"
            trailing={
              <NumText variant="label1" weight="bold" color="brand">
                {manwon(monthly)}
              </NumText>
            }
          >
            <Slider
              value={monthly}
              min={0}
              max={cap}
              step={10000}
              onChange={setMonthly}
              accessibilityLabel="매달 넣는 돈"
            />
          </FormField>
        </Stack>

        <DetailRow label="월 평균 지출" value={manwon(expense)} />
        <DetailRow
          label="다 채우는 때"
          value={
            left === 0
              ? "이미 채웠어요"
              : eta
                ? `${eta}개월 뒤`
                : "넣는 돈을 정해 주세요"
          }
          divider
        />

        <Stack style={styles.gap} />
        <Band />

        <Stack style={styles.list}>
          <SectionHeader first title="어디에 둘까" />
          <ListRow
            title="파킹통장"
            subtitle="원금 보장 · 언제든 뺄 수 있어요"
            onPress={() => router.push("/invest/type/parking")}
          />
          <ListRow
            title="CMA"
            subtitle="증권사 계좌 · 예금자보호는 종금형만"
            onPress={() => router.push("/invest/type/cma")}
          />
        </Stack>

        <Note>
          {
            "생활비 3~6개월치를 먼저 두는 건 널리 쓰이는 일반 원칙이에요.\n소득이 들쭉날쭉하면 더 길게 잡는 편이 좋아요."
          }
        </Note>
      </ScrollView>

      <ActionArea>
        <Button
          label="저장"
          onPress={() => {
            void savePlan({
              emergencyMonths: Number(months),
              emergencySaved,
              allocation:
                putSlice(plan.allocation, {
                  id: EMERGENCY_SLICE,
                  label: "비상금",
                  amount: monthly,
                }) ?? plan.allocation,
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
  form: { paddingBottom: space["4xl"] },
  gap: { height: space["4xl"] },
  list: { paddingBottom: space.md },
});
