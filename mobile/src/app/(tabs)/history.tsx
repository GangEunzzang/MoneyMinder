import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { activeCount, applyFilter, isDefault, useFilter } from '@/entities/filter/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import {
  type DayGroup,
  dayGroupIndex,
  dayGroups,
  monthKey,
  sumExpense,
  sumIncome,
  txnMeta,
  txnTitle,
  type Transaction,
} from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import {
  defaultWeek,
  monthWeeks,
  noSpendDaysInMonth,
  WeekStrip,
  weekView,
} from '@/features/mission';
import { monthPace } from '@/features/report';
import { dateFull, monthHeading, shiftMonth, signedWon, won, wonUnit } from '@/shared/lib/format';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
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

export default function HistoryScreen() {
  const c = useColors();
  const transactions = useLedger((s) => s.transactions);
  const categories = useCategories();
  const methods = usePaymentMethods((s) => s.methods);
  const filter = useFilter((s) => s.filter);
  const [ym, setYm] = useState(() => monthKey(new Date()));
  const [picking, setPicking] = useState(false);
  const [pickedWeek, setPickedWeek] = useState<string | null>(null);
  const list = useRef<FlatList<DayGroup>>(null);

  const view = useMemo(() => {
    const today = new Date();
    const scope = applyFilter(transactions, filter, ym, today);
    const entries = dayGroups(scope);

    const weeks = monthWeeks(ym, today);
    const week = pickedWeek != null && weeks.includes(pickedWeek) ? pickedWeek : defaultWeek(ym, today);
    const at = weeks.indexOf(week);

    return {
      entries,
      income: sumIncome(scope),
      expense: sumExpense(scope),
      noSpendCount: noSpendDaysInMonth(transactions, ym, today),
      methodName: new Map(methods.map((m) => [m.id, m.name])),
      // 범위 필터가 다른 달을 보여 주는 동안은 주 띠의 날짜가 목록과 맞지 않는다.
      week: filter.range === 'month' ? weekView(transactions, scope, week, ym, today, isDefault(filter)) : null,
      prevWeek: at > 0 ? weeks[at - 1] : null,
      nextWeek: at >= 0 && at < weeks.length - 1 ? weeks[at + 1] : null,
    };
  }, [transactions, ym, methods, filter, pickedWeek]);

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

  const renderEntry = ({ item: entry }: { item: DayGroup }) => (
    <View style={[styles.day, { borderBottomColor: c.line }]}>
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
  );

  const scrollToDay = (date: string) => {
    const index = dayGroupIndex(view.entries, date);
    if (index >= 0) list.current?.scrollToIndex({ index, animated: true });
  };

  // 천만원대는 세 칸 폭에 본문 크기로 안 들어간다. 한 단계 작은 글씨로 내리고 「원」을 뗀다.
  const tight = Math.max(view.expense, view.income) >= TIGHT_FROM;

  const header = (
    <>
      <Stack gap="xl" style={styles.summary}>
        <Row>
          <Chip
            label={monthHeading(ym)}
            accessibilityLabel="월 선택"
            trailing={<IconCaretDown size={16} color={c.ink} />}
            onPress={() => setPicking(true)}
          />
        </Row>
        <Row style={[styles.stats, { borderColor: c.line }]}>
          <SummaryStat
            label="지출"
            value={tight ? won(view.expense) : `${won(view.expense)}원`}
            tone="inkStrong"
            tight={tight}
          />
          <SummaryStat label="수입" value={`+${won(view.income)}`} tone="positive" tight={tight} divided />
          {/* 무지출은 한 달 전체로 센다. 걸러 보는 동안은 옆의 걸러진 합계와 기준이 달라 내린다. */}
          {filters === 0 ? (
            <SummaryStat label="무지출" value={`${view.noSpendCount}일`} tone="brand" tight={tight} divided />
          ) : null}
        </Row>
        {/* 지난달 비교는 한 달 전체 이야기다. 걸러 보는 동안은 옆의 합계와 어긋나니 내린다. */}
        {filters === 0 && pace.previous > 0 ? (
          <ContentBadge
            label={`지난달 같은 기간보다 ${wonUnit(pace.saved)} ${pace.saved >= 0 ? '덜' : '더'} 쓰는 중`}
            tone={pace.saved >= 0 ? 'positive' : 'negative'}
          />
        ) : null}
        {view.week ? (
          <WeekStrip
            week={view.week}
            onPick={scrollToDay}
            onPrev={view.prevWeek ? () => setPickedWeek(view.prevWeek) : undefined}
            onNext={view.nextWeek ? () => setPickedWeek(view.nextWeek) : undefined}
          />
        ) : null}
      </Stack>

      <Band />
    </>
  );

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
      <FlatList
        ref={list}
        data={view.entries}
        keyExtractor={(entry) => entry.date}
        renderItem={renderEntry}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <EmptyState
            inline
            icon={<IconReceipt size={28} color={c.inkMuted} />}
            title={`${monthHeading(ym)} 내역이 없어요`}
            body={'지출이나 수입을 기록하면\n여기에 차곡차곡 쌓여요'}
          />
        }
        onScrollToIndexFailed={({ index, averageItemLength }) => {
          list.current?.scrollToOffset({ offset: averageItemLength * index, animated: false });
          setTimeout(() => list.current?.scrollToIndex({ index, animated: true }), 80);
        }}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      />

      <BottomSheet visible={picking} title="월 선택" onClose={() => setPicking(false)}>
        {months.map((m) => (
          <SettingRow
            key={m}
            label={monthHeading(m)}
            trailing={m === ym ? <IconCheck size={22} color={c.brand} /> : <View />}
            onPress={() => {
              setYm(m);
              setPickedWeek(null);
              setPicking(false);
            }}
          />
        ))}
      </BottomSheet>
    </>
  );
}

const TIGHT_FROM = 10_000_000;

/** 라벨은 값의 이름표지 색 코드가 아니다. 색은 값에만 얹는다. */
function SummaryStat({
  label,
  value,
  tone,
  tight,
  divided,
}: {
  label: string;
  value: string;
  tone: 'inkStrong' | 'positive' | 'brand';
  tight: boolean;
  divided?: boolean;
}) {
  const c = useColors();

  return (
    <Stack
      gap="xxs"
      accessible
      accessibilityLabel={`${label} ${value}`}
      style={[styles.stat, divided && { borderLeftWidth: 1, borderLeftColor: c.line }]}
    >
      <Text variant="caption1" color="inkMuted">
        {label}
      </Text>
      <NumText variant={tight ? 'label1' : 'body2'} weight="bold" color={tone} numberOfLines={1}>
        {value}
      </NumText>
    </Stack>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: screenPadding, paddingBottom: FAB + space['6xl'] },
  summary: { paddingBottom: space.xl },
  stats: { alignItems: 'stretch', borderWidth: 1, borderRadius: radius.lg },
  stat: { flex: 1, paddingVertical: space.xl, paddingHorizontal: space.lg },
  day: { paddingTop: space.xs, borderBottomWidth: 1 },
});
