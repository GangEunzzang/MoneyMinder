import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { findMission, type MissionPeriod, PERIOD_LABEL, targetLabel } from '@/entities/mission/model';
import { useMissions } from '@/entities/mission/store';
import { filterMonth, isExpense, monthKey } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { toDateKey } from '@/shared/lib/format';
import { requestPermission } from '@/shared/lib/notifications';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  Button,
  Chip,
  EmptyState,
  FormField,
  IconBadge,
  IconTarget,
  Note,
  NumText,
  Row,
  ScreenHeader,
  Segmented,
  Stack,
  Text,
  type SegmentItem,
} from '@/shared/ui';

const PERIODS: SegmentItem<MissionPeriod>[] = (['week', 'month', 'forever'] as const).map(
  (value) => ({ value, label: PERIOD_LABEL[value] }),
);

export default function MissionSetup() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const spec = findMission(id);
  const start = useMissions((s) => s.start);
  const transactions = useLedger((s) => s.transactions);

  const [target, setTarget] = useState(spec?.defaultTarget ?? 0);
  const [period, setPeriod] = useState<MissionPeriod>('week');

  /** 목표를 고르기 전에 "지금 얼마나 쓰는지"를 보여줘야 숫자를 정할 수 있다. */
  const baseline = useMemo(() => {
    if (!spec?.categoryId) return null;
    const month = filterMonth(transactions, monthKey(new Date()));
    const hits = month.filter((t) => isExpense(t) && t.categoryId === spec.categoryId);
    if (hits.length === 0) return null;

    return Math.round((hits.length / 4) * 10) / 10;
  }, [transactions, spec]);

  if (!spec) {
    return (
      <>
        <ScreenHeader title="미션 설정" />
        <EmptyState
          icon={<IconTarget size={28} color={c.inkMuted} />}
          title="없는 미션이에요"
          body="다른 미션을 골라 시작해 보세요"
          actionLabel="미션 고르기"
          onAction={() => router.replace('/missions')}
        />
      </>
    );
  }

  const onStart = () => {
    start({ id: spec.id, target, period, startedOn: toDateKey(new Date()) });

    // 미션을 시작한 지금이 알림의 값을 가장 잘 아는 순간이다 ([[DECISIONS#BD14]]).
    // iOS 는 한 번 거절하면 다시 물을 수 없어 온보딩에서 먼저 묻지 않는다.
    requestPermission().catch(() => undefined);

    router.replace('/missions');
  };

  return (
    <>
      <ScreenHeader title="미션 설정" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Row gap="xl" style={styles.head}>
          <IconBadge tone={spec.tintSoft} size={48} round="xl">
            <IconTarget size={24} color={c[spec.tint]} />
          </IconBadge>
          <Stack gap="xxs" style={styles.headText}>
            <Text variant="headline1" weight="bold" color="inkStrong">
              {spec.title}
            </Text>
            <Text variant="label1" color="inkMuted">
              {spec.summary}
            </Text>
          </Stack>
        </Row>

        <Stack gap="5xl">
          <FormField
            label={spec.question}
            trailing={
              <NumText variant="label1" weight="bold" color="brand">
                {spec.unit === 'won' ? target.toLocaleString('ko-KR') : target}
                {spec.unitLabel}
              </NumText>
            }
          >
            <Row gap="md" style={styles.choices}>
              {spec.targetChoices.map((choice) => (
                <Chip
                  key={choice}
                  label={targetLabel(spec, choice)}
                  selected={choice === target}
                  onPress={() => setTarget(choice)}
                />
              ))}
            </Row>
          </FormField>

          <FormField label="기간">
            <Segmented items={PERIODS} value={period} onChange={setPeriod} />
          </FormField>
        </Stack>

        {baseline != null ? (
          <Note>{`지난 4주 평균은 주 ${baseline}${spec.unitLabel}이었어요`}</Note>
        ) : null}
      </ScrollView>

      <ActionArea>
        <Button label="미션 시작하기" onPress={onStart} />
      </ActionArea>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
  head: { paddingTop: space.md, paddingBottom: space['6xl'] },
  headText: { flex: 1 },
  choices: { flexWrap: 'wrap', rowGap: space.md },
});
