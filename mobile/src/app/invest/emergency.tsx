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
  textOf,
  useInvest,
} from "@/features/invest";
import { won } from "@/shared/lib/format";
import { screenPadding, space } from "@/shared/theme";
import {
  ActionArea,
  AmountSheet,
  Band,
  Button,
  Chip,
  DetailRow,
  FieldButton,
  FormField,
  ListRow,
  Note,
  ProgressBar,
  Row,
  ScreenHeader,
  SectionHeader,
  SectionMessage,
  Stack,
  Summary,
} from "@/shared/ui";

const MONTH_CHIPS = [3, 6, 12];
const MONTH_ALL = Array.from({ length: 12 }, (_, i) => i + 1);

export default function EmergencyScreen() {
  const { plan, surplus, savePlan, content } = useInvest();
  const expense = surplus?.expense ?? 0;
  const [months, setMonths] = useState(plan.emergencyMonths);
  const [monthly, setMonthly] = useState(sliceAmount(plan.allocation, EMERGENCY_SLICE));
  const [emergencySaved, setSaved] = useState(plan.emergencySaved);
  const [editing, setEditing] = useState<'saved' | 'monthly' | null>(null);
  const [allMonths, setAllMonths] = useState(false);
  const {
    target,
    left,
    monthsToFill: eta,
  } = emergencyProgress({
    expense,
    months,
    saved: emergencySaved,
    monthly,
  });
  const average = surplus?.average ?? 0;

  return (
    <>
      <EdgeBackOnly />
      <ScreenHeader title="비상금" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Summary
          label="비상금 목표까지 남은 돈"
          value={won(left)}
          caption={`월평균 생활비 ${won(expense)}원 × ${months}개월`}
        >
          <ProgressBar value={target > 0 ? emergencySaved / target : 0} height={space.xs} />
        </Summary>
        <DetailRow label="모은 돈" value={`${won(emergencySaved)}원`} />
        <DetailRow label="목표" value={`${won(target)}원`} divider />

        <Stack gap="5xl" style={styles.form}>
          <FormField label="몇 달치 생활비를 둘까요?">
            <Row gap="md" style={styles.wrap}>
              {(allMonths ? MONTH_ALL : [...new Set([...MONTH_CHIPS, months])].sort((x, y) => x - y)).map((m) => (
                <Chip key={m} label={`${m}개월`} selected={m === months} onPress={() => setMonths(m)} />
              ))}
              {allMonths ? null : <Chip label="직접" onPress={() => setAllMonths(true)} />}
            </Row>
          </FormField>
          <FormField label="지금 모아 둔 돈">
            <FieldButton
              value={`${won(emergencySaved)}원`}
              placeholder="0원"
              onPress={() => setEditing('saved')}
            />
          </FormField>
          <FormField label="매달 모을 돈">
            <FieldButton value={`${won(monthly)}원`} placeholder="0원" onPress={() => setEditing('monthly')} />
          </FormField>
          <SectionMessage
            title={
              left === 0
                ? '이미 다 채웠어요'
                : eta
                  ? `같은 금액을 모으면 약 ${eta}개월`
                  : '매달 모을 돈을 정해 주세요'
            }
            description={
              left === 0 ? '남는 돈은 다음 단계로 넘겨도 돼요' : `가계부상 매달 남는 돈 ${manwon(average)} 안에서 정해요`
            }
          />
        </Stack>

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

        <Note>{textOf(content, "emergency.note")}</Note>
      </ScrollView>

      <AmountSheet
        visible={editing != null}
        title={editing === 'saved' ? '지금 모아 둔 돈' : '매달 모을 돈'}
        value={editing === 'saved' ? emergencySaved : monthly}
        hint={editing === 'saved' ? '바로 꺼내 쓸 수 있는 비상금만' : undefined}
        onClose={() => setEditing(null)}
        onConfirm={(n) => {
          if (editing === 'saved') setSaved(n);
          else setMonthly(n);
          setEditing(null);
        }}
      />

      <ActionArea>
        <Button
          label="비상금 계획 저장"
          onPress={() => {
            void savePlan({
              emergencyMonths: months,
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
  form: { paddingTop: space["4xl"], paddingBottom: space["4xl"] },
  wrap: { flexWrap: "wrap" },
  gap: { height: space["4xl"] },
  list: { paddingBottom: space.md },
});
