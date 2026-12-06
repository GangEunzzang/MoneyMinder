import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { activeCount, applyFilter, isDefault, useFilter } from '@/entities/filter/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import {
  groupByDate,
  monthKey,
  sumExpense,
  sumIncome,
  txnMeta,
  txnTitle,
  type Transaction,
} from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { isNoSpendDay, noSpendDaysInMonth } from '@/features/mission';
import { monthPace } from '@/features/report';
import { dateFull, monthHeading, shiftMonth, signedWon, won, wonUnit } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  BottomSheet,
  Chip,
  ContentBadge,
  EmptyState,
  FAB,
  IconButton,
  IconCalendar,
  IconCaretDown,
  IconCheck,
  IconFilter,
  IconReceipt,
  IconSearch,
  ListRow,
  NumText,
  Row,
  ScreenHeader,
  SectionHeader,
  SettingRow,
  Stack,
  Text,
} from '@/shared/ui';

/** 월 선택기에 띄울 과거 범위. 이보다 옛날은 기록도 거의 없다. */
const PICKER_MONTHS = 12;

type Entry =
  | { kind: 'day'; date: string; rows: Transaction[] }
  | { kind: 'noSpend'; date: string; until: string; days: number };

export default function HistoryScreen() {
  const c = useColors();
  const transactions = useLedger((s) => s.transactions);
  const categories = useCategories();
  const methods = usePaymentMethods((s) => s.methods);
  const filter = useFilter((s) => s.filter);
  const [ym, setYm] = useState(() => monthKey(new Date()));
  const [picking, setPicking] = useState(false);

  const view = useMemo(() => {
    const scope = applyFilter(transactions, filter, ym, new Date());
    const byDate = groupByDate(scope);
    const dates = [...byDate.keys()];
    // 무지출인 날은 거래가 없어 그룹이 안 생긴다. 판정 결과를 타임라인에 직접 끼워 넣는다.
    // 필터가 걸린 동안은 넣지 않는다 — 걸러낸 목록에 "안 쓴 날"을 섞으면 뭘 보는 중인지 흐려진다.
    const entries: Entry[] = [
      ...dates.map((date) => ({ kind: 'day' as const, date, rows: byDate.get(date)! })),
      ...(isDefault(filter) ? noSpendRuns(transactions, ym, new Date()) : []),
    ].sort((a, b) => b.date.localeCompare(a.date));

    return {
      entries,
      income: sumIncome(scope),
      expense: sumExpense(scope),
      noSpendCount: noSpendDaysInMonth(transactions, ym, new Date()),
      methodName: new Map(methods.map((m) => [m.id, m.name])),
    };
  }, [transactions, ym, methods, filter]);

  const filters = activeCount(filter);
  const pace = useMemo(() => monthPace(transactions, ym, new Date()), [transactions, ym]);

  const months = useMemo(() => {
    const now = monthKey(new Date());

    return Array.from({ length: PICKER_MONTHS }, (_, i) => shiftMonth(now, -i));
  }, []);

  const renderRow = (t: Transaction) => {
    const cat = findCategory(categories, t.categoryId);
    const method = t.paymentMethodId ? view.methodName.get(t.paymentMethodId) : null;

    return (
      <ListRow
        key={t.id}
        leading={<MerchantIcon merchant={t.merchant} category={cat} />}
        title={txnTitle(t, cat.label)}
        subtitle={txnMeta(t, cat.label, method)}
        value={signedWon(t.type === 'expense' ? -t.amount : t.amount)}
        valueColor={t.type === 'income' ? 'positive' : 'ink'}
        onPress={() => router.push(`/transaction/${t.id}`)}
      />
    );
  };

  return (
    <>
      <ScreenHeader
        variant="display"
        title="내역"
        right={
          <>
            <IconButton label="검색" onPress={() => router.push('/history/search')}>
              <IconSearch size={24} color={c.ink} />
            </IconButton>
            <IconButton
              label="필터"
              active={filters > 0}
              onPress={() => router.push('/history/filter')}
            >
              <IconFilter size={24} color={filters > 0 ? c.brand : c.ink} />
            </IconButton>
            <IconButton label="달력으로 보기" onPress={() => router.push('/history/calendar')}>
              <IconCalendar size={24} color={c.ink} />
            </IconButton>
          </>
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack gap="lg" style={styles.summary}>
          <Row>
            <Chip
              label={monthHeading(ym)}
              accessibilityLabel="월 선택"
              trailing={<IconCaretDown size={16} color={c.ink} />}
              onPress={() => setPicking(true)}
            />
          </Row>
          <Stack gap="xs">
            <Row gap="xl" style={styles.stats}>
              <SummaryStat label="지출" value={`${won(view.expense)}원`} tone="inkStrong" lead />
              <Row gap="xl">
                <SummaryStat label="수입" value={`+${won(view.income)}`} tone="positive" />
                <SummaryStat label="무지출" value={`${view.noSpendCount}일`} tone="brand" />
              </Row>
            </Row>
            {pace.previous > 0 ? (
              <Text variant="label2" weight="medium" color={pace.saved >= 0 ? 'positive' : 'negative'}>
                지난달 같은 기간보다 {wonUnit(pace.saved)} {pace.saved >= 0 ? '덜' : '더'} 쓰는 중
              </Text>
            ) : null}
          </Stack>
        </Stack>

        <Band />

        {view.entries.length === 0 ? (
          <EmptyState
            inline
            icon={<IconReceipt size={28} color={c.inkMuted} />}
            title={`${monthHeading(ym)} 내역이 없어요`}
            body={'지출이나 수입을 기록하면\n여기에 차곡차곡 쌓여요'}
          />
        ) : (
          view.entries.map((entry) =>
            entry.kind === 'noSpend' ? (
              <View key={`${entry.kind}-${entry.date}`} style={[styles.day, { borderBottomColor: c.line }]}>
                <SectionHeader
                  size="xsmall"
                  first
                  title={
                    entry.days === 1
                      ? shortDate(entry.date)
                      : `${shortDate(entry.date)} ~ ${shortDate(entry.until)}`
                  }
                  trailing={
                    <ContentBadge
                      label={entry.days === 1 ? '무지출' : `무지출 ${entry.days}일`}
                      tone="violet"
                    />
                  }
                />
              </View>
            ) : (
              <View key={`${entry.kind}-${entry.date}`} style={[styles.day, { borderBottomColor: c.line }]}>
                {/* 일자 줄에 그날 합계를 얹는다. 라벨만 있으면 빈 줄이 하루마다 생긴다. */}
                <SectionHeader
                  size="xsmall"
                  first
                  title={dateFull(entry.date)}
                  trailing={
                    <NumText variant="label1" color="inkMuted">
                      {sumExpense(entry.rows) > 0 ? `-${won(sumExpense(entry.rows))}` : ''}
                    </NumText>
                  }
                />
                {entry.rows.map((t) => renderRow(t))}
              </View>
            ),
          )
        )}
      </ScrollView>

      <BottomSheet visible={picking} title="월 선택" onClose={() => setPicking(false)}>
        {months.map((m) => (
          <SettingRow
            key={m}
            label={monthHeading(m)}
            trailing={m === ym ? <IconCheck size={22} color={c.brand} /> : <View />}
            onPress={() => {
              setYm(m);
              setPicking(false);
            }}
          />
        ))}
      </BottomSheet>
    </>
  );
}

/** 라벨은 값의 이름표지 색 코드가 아니다. 색은 값에만 얹는다. */
function SummaryStat({
  label,
  value,
  tone,
  lead,
}: {
  label: string;
  value: string;
  tone: 'inkStrong' | 'positive' | 'brand';
  lead?: boolean;
}) {
  return (
    <Row gap="xs" accessible accessibilityLabel={`${label} ${value}`}>
      <Text variant="label1" color="inkMuted">
        {label}
      </Text>
      <NumText variant={lead ? 'body2' : 'label1'} weight="bold" color={tone}>
        {value}
      </NumText>
    </Row>
  );
}

/**
 * 그 달의 무지출 구간. 하루씩 배너를 깔면 기록이 적은 달은 화면이 배너로 뒤덮여
 * 정작 쓴 날이 안 보인다 — 이어지는 날은 한 줄로 묶는다.
 * 첫 기록 이전과 미래는 세지 않는다.
 */
function noSpendRuns(
  transactions: readonly Transaction[],
  ym: string,
  today: Date,
): Extract<Entry, { kind: 'noSpend' }>[] {
  const first = transactions.reduce<string | null>(
    (min, t) => (min == null || t.date < min ? t.date : min),
    null,
  );
  if (first == null) return [];

  const [y, m] = ym.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const runs: Extract<Entry, { kind: 'noSpend' }>[] = [];
  let open: { from: string; to: string; days: number } | null = null;

  const flush = () => {
    if (open) runs.push({ kind: 'noSpend', date: open.from, until: open.to, days: open.days });
    open = null;
  };

  for (let d = 1; d <= lastDay; d += 1) {
    const key = `${ym}-${String(d).padStart(2, '0')}`;
    if (key > todayKey) break;
    if (key < first || !isNoSpendDay(transactions, key)) {
      flush();
      continue;
    }
    open = open ? { from: open.from, to: key, days: open.days + 1 } : { from: key, to: key, days: 1 };
  }
  flush();

  return runs;
}

/** "7월 26일" — 배너는 요일까지 필요 없다. */
function shortDate(dateKey: string): string {
  const [, m, d] = dateKey.split('-').map(Number);

  return `${m}월 ${d}일`;
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: screenPadding, paddingBottom: FAB + space['6xl'] },
  summary: { paddingBottom: space['3xl'] },
  stats: { flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', rowGap: space.xs },
  day: { paddingTop: space.xs, borderBottomWidth: 1 },
});
