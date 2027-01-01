import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { useMissions } from '@/entities/mission/store';
import { isExpense, monthKey, toDateKey } from '@/entities/transaction/model';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { useLedger } from '@/entities/transaction/store';
import { type CalendarDay, noSpendCalendar, type WeekGoal, usePendingDay } from '@/features/mission';
import { dateFull, signedWon, won, wonShort } from '@/shared/lib/format';
import { type ColorName, radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  Button,
  IconCheck,
  ListRow,
  MonthPager,
  NumText,
  Row,
  ScreenHeader,
  SectionHeader,
  SectionMessage,
  Stack,
  Stat,
  StatBox,
  Text,
} from '@/shared/ui';

/** 미션의 한 주와 같게 월요일 시작. */
const HEADS = ['월', '화', '수', '목', '금', '토', '일'] as const;

export default function MissionCalendar() {
  const transactions = useLedger((s) => s.transactions);
  const categories = useCategories();
  const pending = usePendingDay();
  const weeklyGoal = useMissions((s) => s.weeklyGoal);
  const confirmDay = useMissions((s) => s.confirmDay);
  const todayKey = toDateKey(new Date());
  const [ym, setYm] = useState(() => monthKey(new Date()));
  const [picked, setPicked] = useState(todayKey);

  const cal = useMemo(
    () => noSpendCalendar(transactions, ym, new Date(), weeklyGoal, pending),
    [transactions, pending, ym, weeklyGoal],
  );
  const spent = useMemo(() => {
    const byDay = new Map<string, number>();
    for (const t of transactions) {
      if (isExpense(t) && t.date.startsWith(ym)) byDay.set(t.date, (byDay.get(t.date) ?? 0) + t.amount);
    }

    return byDay;
  }, [transactions, ym]);

  const days = cal.weeks.flatMap((w) => w.days).filter((d) => !d.outside && !d.future && !d.beforeRecords);
  const spendDays = days.filter((d) => (spent.get(d.key) ?? 0) > 0).length;
  const pickedRows = transactions.filter((t) => t.date === picked && isExpense(t));
  const pickedTotal = pickedRows.reduce((sum, t) => sum + t.amount, 0);
  const pickedIsPending = picked === pending.key;
  const pickedFuture = picked > todayKey;

  return (
    <>
      <ScreenHeader title="무지출 캘린더" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack gap="xl" style={styles.top}>
          <MonthPager ym={ym} onChange={setYm} />
          <StatBox>
            <Stat label="무지출" value={`${cal.noSpend}일`} />
            <Stat label="쓴 날" value={`${spendDays}일`} divided />
            <Stat label="주 목표" value={`${cal.weeksMet}/${cal.weeksCounted}주`} divided />
          </StatBox>
        </Stack>

        <Stack gap="sm">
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
                <Day
                  key={d.key}
                  day={d}
                  spent={spent.get(d.key) ?? 0}
                  pending={d.key === pending.key}
                  picked={d.key === picked}
                  onPress={() => setPicked(d.key)}
                />
              ))}
              <Goal goal={week.goal} />
            </Row>
          ))}
        </Stack>

        <Text variant="caption1" color="inkMuted" style={styles.legend}>
          ✓ 무지출 · ? 아직 확인 전 · 숫자는 그날 쓴 돈
        </Text>

        <Band />

        <SectionHeader first title={dateFull(picked)} meta={pickedTotal > 0 ? `${won(pickedTotal)}원` : undefined} />
        {pickedFuture ? (
          <Text variant="label1" color="inkMuted">
            아직 오지 않은 날이에요
          </Text>
        ) : pickedIsPending ? (
          <Stack gap="xl">
            <SectionMessage
              title="아직 무지출을 확인하지 않았어요"
              description="빠진 지출이 없는지 본 뒤 확인해 주세요"
            />
            <Button
              label="오늘 무지출 확인"
              onPress={() => {
                confirmDay(picked);
                router.push('/missions/celebrate');
              }}
            />
          </Stack>
        ) : pickedRows.length === 0 ? (
          <Text variant="label1" color="brand" weight="medium">
            한 푼도 안 쓴 날이에요
          </Text>
        ) : (
          pickedRows.map((t) => {
            const cat = findCategory(categories, t.categoryId);

            return (
              <ListRow
                key={t.id}
                leading={<MerchantIcon merchant={t.merchant} category={cat} />}
                title={t.merchant || cat.label}
                subtitle={cat.label}
                value={signedWon(-t.amount)}
                onPress={() => router.push(`/transaction/${t.id}`)}
              />
            );
          })
        )}
      </ScrollView>
    </>
  );
}

function Day({
  day,
  spent,
  pending,
  picked,
  onPress,
}: {
  day: CalendarDay;
  spent: number;
  pending: boolean;
  picked: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  const muted = day.outside || day.future || day.beforeRecords;
  const color: ColorName = day.outside || day.future ? 'inkFaint' : day.beforeRecords ? 'inkMuted' : 'ink';

  return (
    <Pressable
      style={styles.cell}
      disabled={day.outside}
      accessibilityRole="button"
      accessibilityLabel={`${day.day}일${day.noSpend ? ' 무지출' : spent > 0 ? ` ${won(spent)}원 씀` : ''}${pending ? ' 확인 전' : ''}`}
      onPress={onPress}
    >
      <View
        style={[
          styles.box,
          picked && !day.outside ? { backgroundColor: c.brandSoft } : null,
          day.today ? [styles.today, { borderColor: c.brand }] : null,
        ]}
      >
        <NumText variant="label1" weight={day.today || picked ? 'bold' : 'medium'} color={picked ? 'brand' : color}>
          {day.day}
        </NumText>
        {day.outside || muted ? (
          <View style={styles.mark} />
        ) : pending ? (
          <Text variant="caption2" weight="bold" color="brand" style={styles.mark}>
            ?
          </Text>
        ) : day.noSpend ? (
          <View style={styles.mark}>
            <IconCheck size={12} color={c.brand} />
          </View>
        ) : (
          <NumText variant="caption2" color="inkMuted" style={styles.mark}>
            {spent > 0 ? wonShort(spent) : ''}
          </NumText>
        )}
      </View>
    </Pressable>
  );
}

function Goal({ goal }: { goal: WeekGoal }) {
  const c = useColors();
  if (goal.state === 'none') return <View style={styles.goal} />;

  const label = goal.state === 'future' ? '–' : `${goal.achieved}/${goal.target}`;
  const tone: ColorName =
    goal.state === 'met' ? 'brand' : goal.state === 'running' ? 'ink' : 'inkFaint';

  return (
    <Row
      gap="xxs"
      center
      style={styles.goal}
      accessible
      accessibilityLabel={`${goal.achieved}일 중 목표 ${goal.target}일`}
    >
      <NumText variant="label2" weight={goal.state === 'met' ? 'bold' : 'medium'} color={tone}>
        {label}
      </NumText>
      {goal.state === 'met' ? <IconCheck size={space.lg} color={c.brand} /> : null}
    </Row>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  top: { paddingTop: space.md, paddingBottom: space['3xl'] },
  cell: { flex: 1, alignItems: 'center' },
  goal: { width: 48, alignItems: 'center', justifyContent: 'center' },
  box: {
    width: 40,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xxs,
  },
  mark: { height: 14, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1.5 },
  legend: { paddingTop: space.xl, paddingBottom: space['3xl'], textAlign: 'center' },
});
