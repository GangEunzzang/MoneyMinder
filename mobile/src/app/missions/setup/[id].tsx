import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { countedPeriod, countsToward, defaultPeriod, findMission, type MissionPeriod, PERIOD_LABEL, periodMatters, questionFor, targetLabel } from '@/entities/mission/model';
import { firstDay, isNoSpendDay, MissionIcon, startOfWeek, usePendingDay } from '@/features/mission';
import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { useMissions } from '@/entities/mission/store';
import { isExpense } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { toDateKey, won, wonShort } from '@/shared/lib/format';
import { requestPermission } from '@/shared/lib/notifications';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  AmountText,
  BottomSheet,
  Button,
  Chip,
  EmptyState,
  FormField,
  IconTarget,
  Keypad,
  NumText,
  Row,
  ScreenHeader,
  Segmented,
  type SegmentItem,
  Stack,
  Text,
} from '@/shared/ui';

const PERIODS: SegmentItem<MissionPeriod>[] = (['week', 'month', 'forever'] as const).map(
  (value) => ({ value, label: PERIOD_LABEL[value] }),
);

export default function MissionSetup() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const spec = findMission(id);
  const start = useMissions((s) => s.start);
  const update = useMissions((s) => s.update);
  // 진행 중인 미션이면 목표만 바꾼다. 다시 시작하면 지금까지의 진행이 사라진다.
  const running = useMissions((s) => s.active.find((m) => m.id === id));
  const transactions = useLedger((s) => s.transactions);
  const pending = usePendingDay();
  const categories = useCategories();

  const [target, setTarget] = useState(running?.target ?? spec?.defaultTarget ?? 0);
  const [period, setPeriod] = useState<MissionPeriod>(running?.period ?? (spec ? defaultPeriod(spec) : 'week'));
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');

  const weeks = useMemo(() => {
    if (!spec || spec.id === 'fixed-cost') return null;
    const today = new Date();
    const thisWeek = startOfWeek(today);
    const todayKey = toDateKey(today);
    const first = firstDay(transactions, pending);
    const labels = ['3주 전', '2주 전', '지난주', '이번 주'];

    return labels.map((label, i) => {
      const startDay = new Date(thisWeek);
      startDay.setDate(thisWeek.getDate() - (3 - i) * 7);
      const keys = Array.from({ length: 7 }, (_, d) => {
        const day = new Date(startDay);
        day.setDate(startDay.getDate() + d);

        return toDateKey(day);
      }).filter((k) => k <= todayKey);
      const inWeek = transactions.filter((t) => isExpense(t) && keys.includes(t.date));
      let value: number;
      if (spec.unit === 'day') value = keys.filter((k) => first != null && k >= first && isNoSpendDay(transactions, k, pending)).length;
      else if (spec.unit === 'won') value = inWeek.reduce((sum, t) => sum + t.amount, 0);
      else value = inWeek.filter((t) => countsToward(spec, t)).length;

      return { label, value };
    });
  }, [transactions, spec, pending]);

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

  const counted = countedPeriod(spec, period);
  const question = questionFor(spec, period);
  const weeklyTarget =
    counted === 'month' ? Math.round(target / 4) : counted === 'day' ? target * 7 : target;
  const avg = weeks ? weeks.slice(0, 3).reduce((sum, w) => sum + w.value, 0) / 3 : 0;
  const peak = weeks ? Math.max(1, weeklyTarget, ...weeks.map((w) => w.value)) : 1;
  const catLabel = spec.countedLabel ?? (spec.categoryId ? findCategory(categories, spec.categoryId).label : '');
  const rules = [
    spec.unit === 'day'
      ? '그날 지출이 0원이면 무지출 · 오늘은 「오늘 무지출 확인」을 눌러야 세요'
      : spec.unit === 'won'
        ? counted === 'day'
          ? '그날 지출 합계로 세요'
          : '이 기간 지출 합계로 세요'
        : `${catLabel} 결제 1건을 1${spec.unitLabel}로 세요 · 한 번에 여러 개를 사도 결제 한 건이면 1${spec.unitLabel}`,
    counted === 'day'
      ? '매일 0원부터 새로 시작해요'
      : counted === 'week'
        ? '매주 월요일에 새로 시작해요'
        : '매달 1일에 새로 시작해요',
    '목표를 못 지켜도 다른 미션과 연속 기록엔 영향이 없어요',
  ];

  const onStart = () => {
    if (running) {
      update(running.id, { target, period });
      router.back();

      return;
    }

    start({ id: spec.id, target, period, startedOn: toDateKey(new Date()) });

    // 미션을 시작한 지금이 알림의 값을 가장 잘 아는 순간이다 ([[DECISIONS#BD14]]).
    // iOS 는 한 번 거절하면 다시 물을 수 없어 온보딩에서 먼저 묻지 않는다.
    requestPermission().catch(() => undefined);

    router.replace('/missions');
  };

  return (
    <>
      <ScreenHeader title={running ? '목표 바꾸기' : '미션 설정'} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Row gap="xl" style={styles.head}>
          <MissionIcon spec={spec} size={48} />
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
            label={question}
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
              {spec.unit === 'won' ? (
                <Chip
                  label={spec.targetChoices.includes(target) ? '직접 입력' : targetLabel(spec, target)}
                  selected={!spec.targetChoices.includes(target)}
                  onPress={() => {
                    setDraft(String(target));
                    setTyping(true);
                  }}
                />
              ) : null}
            </Row>
          </FormField>

          {periodMatters(spec) ? (
            <FormField label="기간">
              <Segmented items={PERIODS} value={period} onChange={setPeriod} />
            </FormField>
          ) : null}
        </Stack>

        {weeks ? (
          <Stack gap="xl" style={styles.block}>
            <Row between>
              <Text variant="body1" weight="bold">
                지난 4주
              </Text>
              <Text variant="label2" color="inkMuted">
                {spec.unit === 'won'
                  ? `주 평균 ${wonShort(avg)}`
                  : `주 평균 ${Math.round(avg * 10) / 10}${spec.unitLabel}`}
              </Text>
            </Row>
            <Row gap="xl" style={styles.bars}>
              {weeks.map((w, i) => {
                const over = spec.unit === 'day' ? false : w.value > weeklyTarget;
                return (
                  <Stack key={w.label} gap="xs" center style={styles.barCol}>
                    <NumText variant="label2" weight="bold" color={over ? 'negative' : i === 3 ? 'brand' : 'ink'}>
                      {spec.unit === 'won' ? wonShort(w.value) : `${w.value}${spec.unitLabel}`}
                    </NumText>
                    <View style={[styles.barTrack, { backgroundColor: c.fillSoft }]}>
                      <View
                        style={[
                          styles.bar,
                          {
                            height: `${Math.max(4, Math.round((w.value / peak) * 100))}%`,
                            backgroundColor: over ? c.negativeSoft : i === 3 ? c.brandFill : c.fillStrong,
                          },
                        ]}
                      />
                    </View>
                    <Text variant="caption1" color="inkMuted">
                      {w.label}
                    </Text>
                  </Stack>
                );
              })}
            </Row>
            {spec.unit !== 'won' ? (
              <Text variant="label2" color="inkSoft">
                {spec.unit === 'day'
                  ? `목표 주 ${weeklyTarget}일 — 지난 4주 중 ${weeks.filter((w) => w.value >= weeklyTarget).length}주를 채웠을 거예요`
                  : `목표 주 ${weeklyTarget}${spec.unitLabel} — 지난 4주 중 ${weeks.filter((w) => w.value <= weeklyTarget).length}주는 지켰을 거예요`}
              </Text>
            ) : null}
          </Stack>
        ) : null}

        <Stack gap="md" style={styles.block}>
          <Text variant="body1" weight="bold">
            이렇게 세요
          </Text>
          {rules.map((rule) => (
            <Row key={rule} gap="md" style={styles.rule}>
              <View style={[styles.dot, { backgroundColor: c.inkFaint }]} />
              <Text variant="label1Reading" color="inkSoft" style={styles.headText}>
                {rule}
              </Text>
            </Row>
          ))}
        </Stack>
      </ScrollView>

      <ActionArea>
        <Button label={running ? '목표 저장' : '미션 시작하기'} onPress={onStart} />
      </ActionArea>

      <BottomSheet visible={typing} title={question} onClose={() => setTyping(false)}>
        <Stack style={styles.sheetAmount}>
          <AmountText
            value={Number(draft) > 0 ? won(Number(draft)) : '0'}
            size="title3"
            color={Number(draft) > 0 ? 'ink' : 'inkFaint'}
          />
        </Stack>
        <Keypad value={draft} onChange={setDraft} />
        <Button
          label="확인"
          muted={!(Number(draft) > 0)}
          style={styles.sheetCta}
          onPress={() => {
            if (!(Number(draft) > 0)) return;
            setTarget(Number(draft));
            setTyping(false);
          }}
        />
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
  head: { paddingTop: space.md, paddingBottom: space['6xl'] },
  headText: { flex: 1 },
  choices: { flexWrap: 'wrap', rowGap: space.md },
  sheetAmount: { paddingVertical: space['3xl'] },
  block: { paddingTop: space['5xl'] },
  bars: { alignItems: 'flex-end' },
  barCol: { flex: 1 },
  barTrack: { width: 28, height: 64, borderRadius: radius.sm, justifyContent: 'flex-end', overflow: 'hidden' },
  bar: { width: '100%', borderRadius: radius.sm },
  rule: { alignItems: 'flex-start' },
  dot: { width: space.xs, height: space.xs, borderRadius: space.xs, marginTop: space.md },
  sheetCta: { marginTop: space.xl },
});
