import { useMemo } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { filterMonth, monthKey } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import {
  avgSpendPerSpendingDay,
  isNoSpendDay,
  noSpendDaysInMonth,
  noSpendSavings,
  usePendingDay,
} from '@/features/mission';
import { dateFull, monthLabel, percent, toDateKey, won, wonUnit } from '@/shared/lib/format';
import { screenPadding, space } from '@/shared/theme';
import {
  Band,
  ListRow,
  NumText,
  ProgressBar,
  Row,
  ScreenHeader,
  SectionHeader,
  Stack,
  Summary,
  Text,
} from '@/shared/ui';

const GOAL = 100_000;

export default function SavingsJar() {
  const transactions = useLedger((s) => s.transactions);
  const pending = usePendingDay();

  const view = useMemo(() => {
    const today = new Date();
    const ym = monthKey(today);
    const monthTxns = filterMonth(transactions, ym);
    const days = noSpendDaysInMonth(transactions, ym, today, pending);
    const savings = noSpendSavings(monthTxns, days);
    const rate = avgSpendPerSpendingDay(monthTxns);
    const todayKey = toDateKey(today);

    const first = transactions.reduce<string | null>(
      (min, t) => (min == null || t.date < min ? t.date : min),
      null,
    );

    const [y, m] = ym.split('-').map(Number);
    const last = new Date(y, m, 0).getDate();
    const entries: string[] = [];
    for (let d = last; d >= 1; d -= 1) {
      const key = `${ym}-${String(d).padStart(2, '0')}`;
      if (key > todayKey) continue;
      if (first == null || key < first) break;
      if (isNoSpendDay(transactions, key, pending)) entries.push(key);
    }

    return { ym, days, savings, rate, entries, todayKey };
  }, [transactions, pending]);

  const amount = view.savings?.amount ?? 0;

  return (
    <>
      <ScreenHeader title="무지출 저금통" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Summary
          label="무지출로 아낀 돈 · 추정"
          value={won(amount)}
          caption={
            view.savings
              ? `무지출 ${view.days}일 × 쓴 날 평균 ${wonUnit(view.rate)} · 실제 저축과는 달라요`
              : `무지출 ${view.days}일 · 평균을 낼 기록이 아직 모자라요`
          }
        />

        <Band />

        <Stack gap="xl" style={styles.block}>
          <SectionHeader title="이번 달 목표" meta={wonUnit(GOAL)} first />
          <ProgressBar value={amount / GOAL} height={space.xs} />
          <Row between gap="xl">
            <Text variant="label2" color="inkMuted" style={styles.grow}>
              {amount >= GOAL
                ? '목표를 넘겼어요. 다음 달도 이 속도로.'
                : `목표까지 ${wonUnit(GOAL - amount)} 남았어요`}
            </Text>
            <NumText variant="label2" weight="bold">
              {percent(amount, GOAL)}%
            </NumText>
          </Row>
        </Stack>

        <Band />

        <Stack style={styles.list}>
          <SectionHeader title="무지출한 날" meta={`${view.entries.length}일`} first />
          {view.entries.length === 0 ? (
            <Text variant="label2" color="inkMuted" style={styles.none}>
              아직 이번 달 무지출인 날이 없어요.{'\n'}
              무지출 하루부터 여기에 쌓여요.
            </Text>
          ) : (
            view.entries.map((key, i) => (
              <ListRow
                key={key}
                title={`${monthLabel(new Date(`${key}T00:00:00`))} ${Number(key.slice(8))}일 무지출`}
                subtitle={key === view.todayKey ? '오늘' : dateFull(key).split(' ')[2]}
                value={view.savings ? `+${won(view.rate)}` : undefined}
                valueColor="positive"
                divider={i > 0}
              />
            ))
          )}
        </Stack>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  block: { paddingBottom: space['4xl'] },
  list: { paddingTop: space.md },
  grow: { flex: 1 },
  none: { paddingVertical: space.xl },
});
