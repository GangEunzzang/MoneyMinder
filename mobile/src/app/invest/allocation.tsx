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
  textOf,
  useInvest,
} from "@/features/invest";
import { won } from "@/shared/lib/format";
import { screenPadding, space, useColors } from "@/shared/theme";
import {
  ActionArea,
  AmountSheet,
  Button,
  DetailRow,
  IconChevronRight,
  ListRow,
  Note,
  ScreenHeader,
  SectionMessage,
  SettingRow,
  Stack,
  Summary,
} from "@/shared/ui";

const BASE_SLICES = [
  { id: EMERGENCY_SLICE, label: "비상금" },
  { id: "saving", label: "저축" },
  { id: "invest", label: "투자" },
];

export default function AllocationScreen() {
  const c = useColors();
  const { plan, surplus, savePlan, content } = useInvest();
  const average = surplus?.average ?? 0;
  // 고친 금액만 들고 있는다. 목록을 통째로 복사하면 다른 화면에서 넣은 종류가 저장 때 사라진다.
  const [edits, setEdits] = useState<Record<string, number>>({});
  const base = BASE_SLICES.filter((b) => !plan.allocation.some((s) => s.id === b.id)).map((b) => ({
    ...b,
    amount: 0,
  }));
  const ordered = [
    ...BASE_SLICES.map((b) => plan.allocation.find((s) => s.id === b.id) ?? base.find((x) => x.id === b.id)!),
    ...plan.allocation.filter((s) => !BASE_SLICES.some((b) => b.id === s.id)),
  ];
  const draft = ordered.map((s) => ({
    ...s,
    amount: edits[s.id] ?? s.amount,
  }));
  const [editing, setEditing] = useState<string | null>(null);
  const editingSlice = draft.find((s) => s.id === editing);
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
          label="가계부상 매달 남는 돈"
          value={won(budget)}
          caption="실제 계좌 잔액 · 빚 · 예정 지출을 먼저 확인해 주세요"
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

        <Stack>
          {draft.map((s, i) => (
            <ListRow
              key={s.id}
              leading={<SliceDot color={sliceColor(i)} />}
              title={s.label}
              value={`${won(s.amount)}원`}
              valueColor={s.amount > 0 ? "ink" : "inkMuted"}
              trailing={<IconChevronRight size={16} color={c.inkFaint} />}
              onPress={() => setEditing(s.id)}
            />
          ))}
          <SettingRow label="다른 종류 넣기" onPress={() => router.push("/invest/types")} />
        </Stack>

        <Stack style={styles.totals}>
          <DetailRow label="배분한 합계" value={`${won(total)}원`} />
          <DetailRow
            label={over > 0 ? "남는 돈보다 많아요" : "아직 나누지 않은 돈"}
            value={`${won(over > 0 ? over : left)}원`}
            divider
          />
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
              description="남는 돈이 생긴 달부터 여기서 나눠요"
            />
          </Stack>
        ) : null}

        <Note>{textOf(content, "allocation.note")}</Note>
      </ScrollView>

      <AmountSheet
        visible={editingSlice != null}
        title={editingSlice ? `${editingSlice.label} · 매달` : ""}
        value={editingSlice?.amount ?? 0}
        hint={`매달 남는 돈 ${manwon(budget)}`}
        onClose={() => setEditing(null)}
        onConfirm={(n) => {
          if (editing) change(editing, n);
          setEditing(null);
        }}
      />

      <ActionArea>
        <Button
          label="배분 저장"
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
  totals: { paddingTop: space["3xl"] },
});
