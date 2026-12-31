import { router } from "expo-router";
import { StyleSheet, View } from "react-native";

import { useAppState } from "@/entities/app/store";
import { useCapture } from "@/entities/capture/store";
import { useRecurring } from "@/entities/recurring/store";
import { useLedger } from "@/entities/transaction/store";
import { space, useColors } from "@/shared/theme";
import {
  Band,
  IconBadge,
  IconBell,
  IconChevronRight,
  IconPencil,
  IconRepeat,
  IconThunder,
  ListRow,
  ProgressBar,
  Row,
  Stack,
  Text,
  TextButton,
} from "@/shared/ui";

/** 홈의 「시작 준비」. 셋업에서 건너뛴 것과 첫 기록이 남아 있는 동안만 보인다. */
export function SetupCard() {
  const c = useColors();
  const setup = useAppState((s) => s.setup);
  const setSetup = useAppState((s) => s.setSetup);
  const hasRecord = useLedger((s) =>
    s.transactions.some((t) => t.source !== "recurring"),
  );
  const hasBill = useRecurring((s) => s.items.length > 0);
  const connected = useCapture(
    (s) => s.autoLastAt != null || s.shortcutReadyAt != null,
  );

  if (!setup || setup.hidden) return null;

  const tasks = [
    {
      id: "record",
      title: "첫 지출 기록하기",
      hint: "금액과 카테고리만 고르면 끝나요",
      done: hasRecord,
      Icon: IconPencil,
      go: () => router.push("/add"),
    },
    {
      id: "auto",
      title: "카드 결제 자동 기록 켜기",
      hint: "한 번 설정하면 결제할 때마다 기록돼요",
      done: connected,
      Icon: IconThunder,
      go: () => router.push("/capture/shortcut"),
    },
    {
      id: "bill",
      title: "고정 지출 등록하기",
      hint: "결제 3일 전에 알려 드려요",
      done: hasBill,
      Icon: IconRepeat,
      go: () => router.push("/recurring/new"),
    },
    {
      id: "goal",
      title: "무지출 목표와 알림 정하기",
      hint: "저녁마다 오늘 지출을 확인해요",
      done: setup.goal,
      Icon: IconBell,
      go: () => router.push("/missions/settings"),
    },
  ];
  const done = tasks.filter((t) => t.done).length;

  if (done === tasks.length) return null;

  return (
    <>
      <View style={styles.block}>
        <Row between gap="xl">
          <Text variant="headline2" weight="bold" color="inkStrong">
            시작 준비
          </Text>
          <TextButton
            label="숨기기"
            size="small"
            color="inkMuted"
            onPress={() => setSetup({ hidden: true })}
          />
        </Row>
        <Stack gap="md" style={styles.bar}>
          <ProgressBar value={done / tasks.length} height={space.sm} />
          <Text variant="label2" color="inkMuted">
            {`${tasks.length}개 중 ${done}개 완료`}
          </Text>
        </Stack>
        <Stack>
          {tasks
            .filter((t) => !t.done)
            .map((t) => (
              <ListRow
                key={t.id}
                leading={
                  <IconBadge tone="brandSoft" round="pill">
                    <t.Icon size={18} color={c.brand} />
                  </IconBadge>
                }
                title={t.title}
                subtitle={t.hint}
                trailing={<IconChevronRight size={16} color={c.inkFaint} />}
                onPress={t.go}
              />
            ))}
        </Stack>
      </View>
      <Band />
      <View style={styles.after} />
    </>
  );
}

const styles = StyleSheet.create({
  block: { paddingTop: space.xl, paddingBottom: space.xl },
  after: { height: space["5xl"] },
  bar: { paddingTop: space.xl, paddingBottom: space.md },
});
