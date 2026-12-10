import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useMissions } from '@/entities/mission/store';
import { monthKey } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { type CalendarDay, calendarCopy, noSpendCalendar, type WeekGoal, usePendingDay } from '@/features/mission';
import { type ColorName, radius, screenPadding, space, useColors } from '@/shared/theme';
import { Band, IconCheck, MonthPager, NumText, Row, ScreenHeader, Stack, Text } from '@/shared/ui';

/** 미션의 한 주와 같게 월요일 시작. */
const HEADS = ['월', '화', '수', '목', '금', '토', '일'] as const;

export default function MissionCalendar() {
  const c = useColors();
  const transactions = useLedger((s) => s.transactions);
  const pending = usePendingDay();
  const weeklyGoal = useMissions((s) => s.weeklyGoal);
  const [ym, setYm] = useState(() => monthKey(new Date()));

  const cal = useMemo(
    () => noSpendCalendar(transactions, ym, new Date(), weeklyGoal, pending),
    [transactions, pending, ym, weeklyGoal],
  );
  const copy = calendarCopy(cal, Number(ym.slice(5)));

  return (
    <>
      <ScreenHeader title="무지출 캘린더" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack gap="xs" style={styles.top}>
          <Text variant="headline2" weight="bold" color="inkStrong">
            {copy.title}
          </Text>
          <Text variant="label2" color="inkMuted">
            {copy.sub}
          </Text>
        </Stack>

        <Band />

        <Stack gap="xl" style={styles.block}>
          <MonthPager ym={ym} onChange={setYm} />

          <Stack gap="md">
            <Row>
              {HEADS.map((h) => (
                <View key={h} style={styles.cell}>
                  <Text variant="caption2" weight="medium" color="inkMuted">
                    {h}
                  </Text>
                </View>
              ))}
              <View style={styles.goal}>
                <Text variant="caption2" weight="medium" color="inkMuted">
                  주 목표
                </Text>
              </View>
            </Row>

            {cal.weeks.map((week) => (
              <Row key={week.days[0].key}>
                {week.days.map((d) => (
                  <Day key={d.key} day={d} />
                ))}
                <Goal goal={week.goal} />
              </Row>
            ))}
          </Stack>

          <Row gap="md" center>
            <View style={[styles.legend, { backgroundColor: c.brandSoft }]}>
              <Text variant="caption2" weight="bold" color="brand">
                1
              </Text>
            </View>
            <Text variant="caption1" color="inkMuted">
              파란 날은 무지출한 날 · 흐린 날은 아직 오지 않은 날
            </Text>
          </Row>
        </Stack>
      </ScrollView>
    </>
  );
}

function Day({ day }: { day: CalendarDay }) {
  const c = useColors();
  // 지난 날(기록 있음) · 첫 기록 전 · 미래를 세 단계로 나눠 같은 흐린 색에 섞이지 않게 한다.
  const color: ColorName = day.noSpend
    ? 'brand'
    : day.outside || day.future
      ? 'inkFaint'
      : day.beforeRecords
        ? 'inkMuted'
        : 'ink';

  return (
    <View
      style={styles.cell}
      accessible
      accessibilityLabel={`${day.day}일${day.noSpend ? ' 무지출' : ''}${day.future ? ' 아직 오지 않은 날' : ''}`}
    >
      <View
        style={[
          styles.disc,
          day.noSpend && !day.outside ? { backgroundColor: c.brandSoft } : null,
          day.today ? [styles.today, { borderColor: c.brand }] : null,
        ]}
      >
        <NumText
          variant="label2"
          weight={day.noSpend || day.today ? 'bold' : 'medium'}
          color={day.outside ? 'inkFaint' : color}
        >
          {day.day}
        </NumText>
      </View>
    </View>
  );
}

function Goal({ goal }: { goal: WeekGoal }) {
  const c = useColors();
  if (goal.state === 'none') return <View style={styles.goal} />;

  const label = goal.state === 'future' ? '–' : `${goal.achieved}/${goal.target}`;
  const tone: ColorName =
    goal.state === 'met' ? 'brand' : goal.state === 'running' ? 'ink' : 'inkFaint';
  const said =
    goal.state === 'met'
      ? '목표를 채운 주'
      : goal.state === 'missed'
        ? '목표를 못 채운 주'
        : goal.state === 'running'
          ? '이번 주'
          : '아직 오지 않은 주';

  return (
    <Row
      gap="xxs"
      center
      style={styles.goal}
      accessible
      accessibilityLabel={`${said} ${goal.achieved}일 중 목표 ${goal.target}일`}
    >
      <NumText variant="label2" weight={goal.state === 'met' ? 'bold' : 'medium'} color={tone}>
        {label}
      </NumText>
      {goal.state === 'met' ? <IconCheck size={space.lg} color={c.brand} /> : null}
    </Row>
  );
}

const DISC = 32;

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  top: { paddingTop: space.md, paddingBottom: space['3xl'] },
  block: { paddingTop: space.xl },
  cell: { flex: 1, alignItems: 'center' },
  goal: { width: 52, alignItems: 'center', justifyContent: 'center' },
  disc: {
    width: DISC,
    height: DISC,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  today: { borderWidth: 1.5 },
  legend: {
    width: space.xl,
    height: space.xl,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
