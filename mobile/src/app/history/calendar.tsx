import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import {
  filterMonth,
  groupByDate,
  monthKey,
  sumExpense,
  txnMeta,
  txnTitle,
} from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { isNoSpendDay, noSpendDaysInMonth } from '@/features/mission';
import { dateFull, signedWon, toDateKey, won } from '@/shared/lib/format';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  Calendar,
  type DayCell,
  ListRow,
  monthCells,
  MonthPager,
  Note,
  Row,
  ScreenHeader,
  SectionHeader,
  Text,
  TextButton,
} from '@/shared/ui';

/** 달력 칸에 -8,500 을 그대로 쓰면 칸을 넘는다. 천/만 단위로 접는다. */
function shortWon(n: number): string {
  if (n >= 10_000) return `-${Math.round(n / 1000) / 10}만`;
  if (n >= 1_000) return `-${Math.round(n / 100) / 10}천`;

  return `-${n}`;
}

export default function HistoryCalendar() {
  const c = useColors();
  const categories = useCategories();
  const methods = usePaymentMethods((s) => s.methods);
  const transactions = useLedger((s) => s.transactions);
  const [ym, setYm] = useState(() => monthKey(new Date()));
  const [picked, setPicked] = useState<string | null>(null);

  const view = useMemo(() => {
    const inMonth = filterMonth(transactions, ym);
    const byDate = groupByDate(inMonth);
    const todayKey = toDateKey(new Date());

    const cells = monthCells(ym, (key): Omit<DayCell, 'key' | 'day'> => {
      const rows = byDate.get(key) ?? [];
      const spent = sumExpense(rows);
      const future = key > todayKey;
      const quiet = !future && isNoSpendDay(transactions, key);

      return {
        muted: future,
        filled: quiet,
        tone: 'violet',
        note: spent > 0 ? shortWon(spent) : undefined,
      };
    });

    return {
      cells,
      noSpend: noSpendDaysInMonth(transactions, ym, new Date()),
      byDate,
      expense: sumExpense(inMonth),
    };
  }, [transactions, ym]);

  const methodName = useMemo(() => new Map(methods.map((m) => [m.id, m.name])), [methods]);
  const rows = picked ? (view.byDate.get(picked) ?? []) : [];

  return (
    <>
      <ScreenHeader
        title="내역 달력"
        right={<TextButton label="목록" size="small" onPress={() => router.back()} />}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <MonthPager ym={ym} onChange={setYm} />

        <View style={styles.calendar}>
          <Calendar
            title={`지출 ${won(view.expense)}원`}
            cells={view.cells}
            onPressDay={(key) => setPicked(key === picked ? null : key)}
            footer={
              <Row gap="md" center>
                <View style={[styles.dot, { backgroundColor: c.brandFill }]} />
                <Text variant="caption1" color="inkMuted">
                  무지출 성공 · 무지출 {view.noSpend}일
                </Text>
              </Row>
            }
          />
        </View>

        {picked ? (
          <>
            <Band />
            <SectionHeader
              first
              title={dateFull(picked)}
              meta={rows.length > 0 ? `${rows.length}건` : undefined}
            />
            {rows.length === 0 ? (
              <Text variant="body2" color="inkMuted" style={styles.quiet}>
                이 날은 한 푼도 쓰지 않았어요.
              </Text>
            ) : (
              rows.map((t) => {
                const cat = findCategory(categories, t.categoryId);

                return (
                  <ListRow
                    key={t.id}
                    leading={
                      <MerchantIcon merchant={t.merchant} category={cat} />
                    }
                    title={txnTitle(t, cat.label)}
                    subtitle={txnMeta(t, cat.label, methodName.get(t.paymentMethodId ?? ''))}
                    value={signedWon(t.type === 'expense' ? -t.amount : t.amount)}
                    valueColor={t.type === 'income' ? 'positive' : 'ink'}
                    onPress={() => router.push(`/transaction/${t.id}`)}
                  />
                );
              })
            )}
          </>
        ) : (
          <Note>날짜를 누르면 그날 기록을 볼 수 있어요.</Note>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: screenPadding,
    paddingBottom: space['5xl'],
  },
  calendar: { paddingTop: space.xl, paddingBottom: space['4xl'] },
  dot: { width: space.md, height: space.md, borderRadius: radius.pill },
  quiet: { paddingVertical: space.xl },
});
