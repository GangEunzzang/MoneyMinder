import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";

import {
  EMERGENCY_SLICE,
  averageLabel,
  emergencyProgress,
  manwon,
  putSlice,
  sliceAmount,
  useInvest,
  useReadiness,
} from "@/features/invest";
import { won } from "@/shared/lib/format";
import { screenPadding, space } from "@/shared/theme";
import {
  ActionArea,
  AmountSheet,
  Button,
  Chip,
  FieldButton,
  FormField,
  Note,
  ProgressBar,
  Row,
  ScreenHeader,
  SectionMessage,
  SheetOption,
  Stack,
  Text,
} from "@/shared/ui";

const MONTH_CHIPS = [3, 6, 12];
const MONTH_ALL = Array.from({ length: 12 }, (_, i) => i + 1);
const TOTAL = 3;

export default function InvestSetup() {
  const { plan, surplus, savePlan } = useInvest();
  const { expenseChecked, debt, checkExpense, setDebt } = useReadiness();
  const [step, setStep] = useState(() => (!expenseChecked ? 0 : debt == null ? 1 : 2));
  const [months, setMonths] = useState(plan.emergencyMonths);
  const [saved, setSaved] = useState(plan.emergencySaved);
  const [monthly, setMonthly] = useState(sliceAmount(plan.allocation, EMERGENCY_SLICE));
  const [editing, setEditing] = useState<"saved" | "monthly" | null>(null);
  const [allMonths, setAllMonths] = useState(false);
  const expense = surplus?.expense ?? 0;
  const { target, monthsToFill } = emergencyProgress({ expense, months, saved, monthly });

  const finish = () => {
    void savePlan({
      emergencyMonths: months,
      emergencySaved: saved,
      allocation:
        putSlice(plan.allocation, { id: EMERGENCY_SLICE, label: "비상금", amount: monthly }) ?? plan.allocation,
    });
    router.back();
  };

  return (
    <>
      <ScreenHeader title="투자 준비" />
      <Stack gap="md" style={styles.progress}>
        <Text variant="label1" weight="bold" color="brand">{`${step + 1} / ${TOTAL}`}</Text>
        <ProgressBar value={(step + 1) / TOTAL} height={space.xs} />
      </Stack>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {step === 0 ? (
          <Stack gap="3xl">
            <Text variant="heading2" weight="bold">{`한 달 생활비가\n${won(expense)}원쯤 맞나요?`}</Text>
            <Text variant="label1Reading" color="inkSoft">
              {`가계부의 ${surplus ? averageLabel(surplus) : "월 평균"} 지출이에요. 비상금 목표가 이 금액으로 정해져요.`}
            </Text>
            <Note>기록하지 않은 지출이 많다면 내역에 먼저 넣어 주세요. 숫자가 실제에 가까워져요.</Note>
          </Stack>
        ) : null}

        {step === 1 ? (
          <Stack gap="xl">
            <Text variant="heading2" weight="bold">{"갚아야 할 빚이 있나요?"}</Text>
            <Text variant="label1Reading" color="inkSoft">
              이자가 높은 빚은 투자 수익보다 빨리 불어나요. 있으면 그것부터 갚는 걸 권해요.
            </Text>
            <Stack>
              <SheetOption label="없어요" selected={debt === "none"} onPress={() => setDebt("none")} />
              <SheetOption
                label="있어요"
                value="카드론 · 현금서비스 · 마이너스통장"
                selected={debt === "has"}
                onPress={() => setDebt("has")}
              />
            </Stack>
          </Stack>
        ) : null}

        {step === 2 ? (
          <Stack gap="4xl">
            <Text variant="heading2" weight="bold">{"비상금은 얼마나 둘까요?"}</Text>
            <FormField label="몇 달치 생활비">
              <Row gap="md" style={styles.wrap}>
                {(allMonths ? MONTH_ALL : [...new Set([...MONTH_CHIPS, months])].sort((a, b) => a - b)).map((m) => (
                  <Chip key={m} label={`${m}개월`} selected={m === months} onPress={() => setMonths(m)} />
                ))}
                {allMonths ? null : <Chip label="직접" onPress={() => setAllMonths(true)} />}
              </Row>
            </FormField>
            <FormField label="지금 모아 둔 돈">
              <FieldButton value={`${won(saved)}원`} placeholder="0원" onPress={() => setEditing("saved")} />
            </FormField>
            <FormField label="매달 모을 돈">
              <FieldButton value={`${won(monthly)}원`} placeholder="0원" onPress={() => setEditing("monthly")} />
            </FormField>
            <SectionMessage
              title={`목표 ${manwon(target)}`}
              description={
                saved >= target
                  ? "이미 다 채웠어요"
                  : monthsToFill
                    ? `매달 ${manwon(monthly)}씩이면 약 ${monthsToFill}개월`
                    : "매달 모을 돈을 정하면 걸리는 기간을 알려 드려요"
              }
            />
          </Stack>
        ) : null}
      </ScrollView>

      <ActionArea>
        {step === 0 ? (
          <Button
            label="맞아요"
            onPress={() => {
              checkExpense();
              setStep(1);
            }}
          />
        ) : step === 1 ? (
          <Button label="다음" muted={debt == null} onPress={() => (debt == null ? undefined : setStep(2))} />
        ) : (
          <Button
            label="저장하고 끝내기"
            muted={saved === 0 && monthly === 0}
            onPress={() => (saved === 0 && monthly === 0 ? undefined : finish())}
          />
        )}
      </ActionArea>

      <AmountSheet
        visible={editing != null}
        title={editing === "saved" ? "지금 모아 둔 돈" : "매달 모을 돈"}
        value={editing === "saved" ? saved : monthly}
        hint={editing === "saved" ? "바로 꺼내 쓸 수 있는 비상금만" : undefined}
        onClose={() => setEditing(null)}
        onConfirm={(n) => {
          if (editing === "saved") setSaved(n);
          else setMonthly(n);
          setEditing(null);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  progress: { paddingHorizontal: screenPadding, paddingBottom: space["3xl"] },
  content: { paddingHorizontal: screenPadding, paddingBottom: space["5xl"] },
  wrap: { flexWrap: "wrap" },
});
