import { useState } from "react";
import { StyleSheet } from "react-native";
import Reanimated from "react-native-reanimated";

import { won } from "@/shared/lib/format";
import { space, useColors } from "@/shared/theme";
import {
  AmountText,
  BottomSheet,
  Button,
  DayGrid,
  IconChevronRight,
  Keypad,
  ListRow,
  Stack,
  Text,
} from "@/shared/ui";

import { enterStep } from "./motion";

/** 고정 지출 하나. 금액을 넣고 다음에서 날짜를 누르면 바로 들어간다. */
export function BillSheet({
  name,
  amount,
  day,
  onClose,
  onConfirm,
  onRemove,
}: {
  name: string;
  amount: number;
  day: number | null;
  onClose: () => void;
  onConfirm: (amount: number, day: number) => void;
  /** 이미 넣은 항목을 고칠 때만 온다. */
  onRemove?: () => void;
}) {
  const c = useColors();
  const [draft, setDraft] = useState(amount > 0 ? String(amount) : "");
  const [picking, setPicking] = useState(false);
  const n = Number(draft) || 0;
  const ready = n > 0;

  return (
    <BottomSheet visible title={name} onClose={onClose}>
      <Stack gap="xs" style={styles.amount}>
        <Text variant="label1" weight="medium" color="inkMuted">
          매달 내는 돈
        </Text>
        <AmountText
          value={ready ? won(n) : "0"}
          size="title3"
          color={ready ? "ink" : "inkFaint"}
        />
      </Stack>
      {picking ? (
        <Reanimated.View entering={enterStep(1)}>
          <Text variant="body2" weight="bold" color="ink">
            매월 며칠에 나가나요?
          </Text>
          <DayGrid value={day} onPick={(d) => onConfirm(n, d)} />
          <Button
            label="금액 다시 넣기"
            variant="secondary"
            style={styles.cta}
            onPress={() => setPicking(false)}
          />
        </Reanimated.View>
      ) : (
        <>
          {day != null ? (
            <ListRow
              title="결제일"
              value={`매월 ${day}일`}
              trailing={<IconChevronRight size={16} color={c.inkMuted} />}
              onPress={() => ready && setPicking(true)}
            />
          ) : null}
          <Keypad value={draft} onChange={setDraft} />
          <Button
            label={
              !ready
                ? "금액을 넣어 주세요"
                : day != null
                  ? "저장하기"
                  : "결제일 고르기"
            }
            muted={!ready}
            style={styles.cta}
            onPress={() => {
              if (!ready) return;
              if (day != null) onConfirm(n, day);
              else setPicking(true);
            }}
          />
          {onRemove ? (
            <Button
              label="목록에서 빼기"
              variant="secondary"
              style={styles.remove}
              onPress={onRemove}
            />
          ) : null}
        </>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  amount: { paddingTop: space.md, paddingBottom: space["3xl"] },
  cta: { marginTop: space.xl },
  remove: { marginTop: space.md },
});
