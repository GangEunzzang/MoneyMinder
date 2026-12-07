import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import {
  calendarMonth,
  cellAmount,
  defaultPick,
  spendOfIncome,
} from '@/entities/transaction/calendarMonth';
import { monthKey, txnMeta, txnTitle } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { noSpendKeysInMonth } from '@/features/mission';
import { dateFull, signedWon, toDateKey, won } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  IconCheck,
  ListRow,
  type MoneyCell,
  MoneyCalendar,
  MonthPager,
  Note,
  ProgressBar,
  Row,
  ScreenHeader,
  SectionHeader,
  Stat,
  StatBox,
  Text,
  TextButton,
} from '@/shared/ui';

export default function HistoryCalendar() {
  const c = useColors();
  const categories = useCategories();
  const methods = usePaymentMethods((s) => s.methods);
  const transactions = useLedger((s) => s.transactions);
  const [ym, setYm] = useState(() => monthKey(new Date()));
  const [picked, setPicked] = useState<string | null>(() => defaultPick(ym, new Date()));

  const view = useMemo(() => {
    const today = new Date();
    const todayKey = toDateKey(today);
    const month = calendarMonth(transactions, ym);
    const noSpend = noSpendKeysInMonth(transactions, ym, today);

    const cells = month.days.map(
      (d): MoneyCell => ({
        key: d.key,
        day: d.day,
        outside: d.outside,
        future: d.key > todayKey,
        today: d.key === todayKey,
        selected: d.key === picked,
        check: !d.outside && noSpend.has(d.key),
        income: cellAmount(d.income),
        spend: cellAmount(d.spend),
      }),
    );

    return { cells, month, share: spendOfIncome(month.spend, month.income) };
  }, [transactions, ym, picked]);

  const methodName = useMemo(() => new Map(methods.map((m) => [m.id, m.name])), [methods]);
  const rows = useMemo(
    () => (picked ? transactions.filter((t) => t.date === picked) : []),
    [transactions, picked],
  );

  return (
    <>
      <ScreenHeader
        title="내역 달력"
        right={<TextButton label="목록" size="small" onPress={() => router.back()} />}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <MonthPager
          ym={ym}
          onChange={(next) => {
            setYm(next);
            setPicked(defaultPick(next, new Date()));
          }}
        />

        <View style={styles.summary}>
          <StatBox
            filled
            footer={
              view.share ? (
                <>
                  <ProgressBar
                    value={view.share.ratio}
                    height={4}
                    color={view.share.over ? 'negative' : 'ink'}
                  />
                  <Text variant="caption1" color={view.share.over ? 'negative' : 'inkMuted'}>
                    {view.share.caption}
                  </Text>
                </>
              ) : undefined
            }
          >
            <Stat label="지출" value={`${won(view.month.spend)}원`} />
            <Stat label="수입" value={`${won(view.month.income)}원`} tone="positive" />
          </StatBox>
        </View>

        <MoneyCalendar
          cells={view.cells}
          onPressDay={(key) => setPicked(key === picked ? null : key)}
        />
        <Row gap="xs" style={styles.legend}>
          <IconCheck size={space.xl} color={c.brand} />
          <Text variant="caption1" color="inkMuted">
            쓴 돈이 없는 날
          </Text>
        </Row>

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
  summary: { paddingTop: space.md, paddingBottom: space['3xl'] },
  legend: { paddingTop: space.lg, paddingBottom: space['4xl'] },
  quiet: { paddingVertical: space.xl },
});
