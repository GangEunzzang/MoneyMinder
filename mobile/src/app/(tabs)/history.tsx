import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';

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
import { monthSummaryFooter } from '@/entities/transaction/monthSummary';
import { useLedger } from '@/entities/transaction/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { MonthSummaryBox } from '@/entities/transaction/MonthSummaryBox';
import {
  defaultWeek,
  monthWeeks,
  WeekStrip,
  weekView,
} from '@/features/mission';
import { monthPace } from '@/features/report';
import { SpaceHeader, useSpaceGroup } from '@/features/together';
import { dateFull, monthHeading, shiftMonth, signedWon, wonUnit } from '@/shared/lib/format';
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
  IconFilter,
  IconReceipt,
  IconSearch,
  ListRow,
  NumText,
  Row,
  SectionHeader,
  SheetOption,
  Stack,
  TextButton,
} from '@/shared/ui';

import GroupEntries from '../together/[id]/entries';

/** 월 선택기에 띄울 과거 범위. 이보다 옛날은 기록도 거의 없다. */
const PICKER_MONTHS = 12;

const YM = /^\d{4}-(0[1-9]|1[0-2])$/;

export default function HistoryScreen() {
  const c = useColors();
  const transactions = useLedger((s) => s.transactions);
  const categories = useCategories();
  const methods = usePaymentMethods((s) => s.methods);
  const filter = useFilter((s) => s.filter);
  const { ym: linkedYm } = useLocalSearchParams<{ ym?: string }>();
  const [ym, setYm] = useState(() => (linkedYm && YM.test(linkedYm) ? linkedYm : monthKey(new Date())));
  // 리포트에서 카테고리를 눌러 들어오면 그 달을 연다. 탭은 이미 떠 있어서 처음 값만으로는 못 받는다.
  const [seenYm, setSeenYm] = useState(linkedYm);
  if (linkedYm !== seenYm) {
    setSeenYm(linkedYm);
    if (linkedYm && YM.test(linkedYm)) setYm(linkedYm);
  }
  const [picking, setPicking] = useState(false);
  const spaceGroup = useSpaceGroup();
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
            {sumExpense(entry.rows) > 0 ? signedWon(-sumExpense(entry.rows)) : ''}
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

  const header = (
    <>
      <Stack gap="xl" style={styles.summary}>
        <Row between>
          <Chip
            label={monthHeading(ym)}
            accessibilityLabel="월 선택"
            trailing={<IconCaretDown size={16} color={c.ink} />}
            onPress={() => setPicking(true)}
          />
          <TextButton
            label="리포트"
            onPress={() => router.push({ pathname: '/stats', params: { ym } })}
          />
        </Row>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${monthHeading(ym)} 리포트 보기`}
          onPress={() => router.push({ pathname: '/stats', params: { ym } })}
        >
          <MonthSummaryBox
            spend={view.expense}
            income={view.income}
            footer={monthSummaryFooter(view.expense, view.income, { filtered: filters > 0 })}
          />
        </Pressable>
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

  const headerIcons = (
    <>
      <IconButton label="검색" onPress={() => router.push('/history/search')}>
        <IconSearch size={22} color={c.ink} />
      </IconButton>
      <IconButton
        label="필터"
        active={filters > 0}
        onPress={() => router.push({ pathname: '/history/filter', params: { ym } })}
      >
        <IconFilter size={22} color={filters > 0 ? c.brand : c.ink} />
      </IconButton>
      <IconButton label="달력으로 보기" onPress={() => router.push('/history/calendar')}>
        <IconCalendar size={22} color={c.ink} />
      </IconButton>
    </>
  );
  const screenHeader = (
    <SpaceHeader
      meLabel="내 가계부"
      right={headerIcons}
      groupRight={
        <IconButton label="검색" onPress={() => router.push('/history/search')}>
          <IconSearch size={22} color={c.ink} />
        </IconButton>
      }
    />
  );

  if (spaceGroup) {
    return (
      <>
        {screenHeader}
        <GroupEntries key={spaceGroup.id} groupId={spaceGroup.id} header={null} tab />
      </>
    );
  }

  return (
    <>
      {screenHeader}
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
            body={'기록한 지출 · 수입이\n여기에 쌓여요'}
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
        <ScrollView style={styles.months} showsVerticalScrollIndicator={false}>
        {months.map((m) => (
            <SheetOption
              key={m}
              label={monthHeading(m)}
              selected={m === ym}
              onPress={() => {
                setYm(m);
                setPickedWeek(null);
                setPicking(false);
              }}
            />
          ))}
        </ScrollView>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: screenPadding, paddingBottom: FAB + space['6xl'] },
  summary: { paddingBottom: space.xl },
  day: { paddingTop: space.xs, borderBottomWidth: 1 },
  months: { maxHeight: 420 },
});
