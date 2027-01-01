import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { EMPTY, useFilter } from '@/entities/filter/store';
import { monthKey } from '@/entities/transaction/model';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { findMerchant, MERCHANT_LOGOS, merchantLetter } from '@/entities/transaction/merchantMark';
import { useRecurring } from '@/entities/recurring/store';
import { monthlyTotal } from '@/entities/recurring/model';
import { useLedger } from '@/entities/transaction/store';
import {
  averageLine,
  biggestChange,
  categoryShares,
  changeSentence,
  firstRecordMonth,
  isQuiet,
  monthAverage,
  monthBars,
  MonthBars,
  quietSentence,
  type ShareRow,
  spentSentence,
  storeList,
  storeShares,
  monthPace,
} from '@/features/report';
import { monthShort, wonUnit } from '@/shared/lib/format';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  CategoryIcon,
  Chip,
  EmptyState,
  IconBadge,
  IconChart,
  IconChevronRight,
  ListRow,
  MonthPager,
  NumText,
  Row,
  ScreenHeader,
  Stack,
  Text,  TextButton,
} from '@/shared/ui';

type Tab = 'category' | 'store';

const YM = /^\d{4}-(0[1-9]|1[0-2])$/;

function startMonth(param: string | undefined): string {
  const now = monthKey(new Date());

  return param && YM.test(param) && param <= now ? param : now;
}

function Amount({ row }: { row: ShareRow }) {
  return (
    <Stack style={styles.amount}>
      <NumText variant="body2" weight="bold" color="ink">
        {wonUnit(row.amount)}
      </NumText>
      <Text variant="caption1" color="inkMuted">
        {row.share}%
      </Text>
    </Stack>
  );
}

const PLAIN = { icon: 'wallet', tint: 'inkSoft', tintSoft: 'fill' } as const;

/** 가게 로고가 앱에 있으면 로고, 없으면 첫 글자. 첫 글자는 색을 입히지 않는다 — 가게마다 색이 달라지면 목록이 시끄럽다. */
function StoreMark({ name }: { name: string }) {
  if (findMerchant(name, MERCHANT_LOGOS)) return <MerchantIcon merchant={name} category={PLAIN} />;

  return (
    <IconBadge tone="fill" round="pill">
      <Text variant="label1" weight="bold" color="inkSoft">
        {merchantLetter(name) ?? '?'}
      </Text>
    </IconBadge>
  );
}

export default function ReportScreen() {
  const c = useColors();
  const params = useLocalSearchParams<{ ym?: string }>();
  const recurrings = useRecurring((s) => s.items);
  const categories = useCategories();
  const transactions = useLedger((s) => s.transactions);
  const [ym, setYm] = useState(() => startMonth(params.ym));
  // 리포트가 떠 있는 채로 다른 달 링크가 오면 화면은 그대로이고 값만 바뀐다.
  const [seenYm, setSeenYm] = useState(params.ym);
  if (params.ym !== seenYm) {
    setSeenYm(params.ym);
    setYm(startMonth(params.ym));
  }
  const [tab, setTab] = useState<Tab>('category');
  const [openRest, setOpenRest] = useState(false);

  const view = useMemo(() => {
    const today = new Date();
    const bars = monthBars(transactions, ym);
    const chosen = bars[bars.length - 1];
    const counted = chosen.beforeStart ? null : monthAverage(bars, today);
    // 평균에 들어간 달이 고른 달 하나뿐이면 평균은 그 달 금액 그대로다 — 같은 숫자를 두 번 말하지 않는다.
    const avg = counted && counted.months === 1 && counted.from === ym ? null : counted;
    const change = biggestChange(transactions, ym, today);

    return {
      bars,
      chosen,
      sentence: spentSentence(ym, chosen.expense, chosen.beforeStart, today),
      avg,
      avgLine: chosen.beforeStart ? null : averageLine(avg, ym, today),
      change,
      first: firstRecordMonth(transactions),
      noBars: bars.every((b) => b.beforeStart),
      byCategory: categoryShares(transactions, ym),
      stores: storeList(storeShares(transactions, ym)),
    };
  }, [transactions, ym]);

  const pick = (next: string) => {
    setYm(next);
    setOpenRest(false);
  };

  const openCategory = (categoryId: string) => {
    useFilter.getState().apply({ ...EMPTY, categoryIds: [categoryId] });
    router.push({ pathname: '/history', params: { ym } });
  };

  // 진행 중인 달은 지난달 같은 날짜까지와 견준다. 지난 달은 비교할 부분 기간이 없다.
  const pace = ym === monthKey(new Date()) ? monthPace(transactions, ym, new Date()) : null;
  const fixedTotal = monthlyTotal(recurrings);
  const fixedSpent = transactions
    .filter((t) => t.autoRecorded && t.type === 'expense' && t.date.startsWith(ym))
    .reduce((sum, t) => sum + t.amount, 0);
  const fixedShare = view.chosen.expense > 0 ? Math.round((fixedSpent / view.chosen.expense) * 100) : 0;
  const changeCat = view.change ? findCategory(categories, view.change.categoryId) : null;
  const empty = view.byCategory.length === 0;

  const storeRow = (row: ShareRow) => (
    <ListRow
      key={row.key}
      leading={<StoreMark name={row.label} />}
      title={row.label}
      subtitle={`${row.count}건`}
      trailing={<Amount row={row} />}
      onPress={() => router.push({ pathname: '/history/search', params: { q: row.label, ym } })}
    />
  );

  return (
    <>
      <ScreenHeader
        title="리포트"
        center={<MonthPager inline screen="리포트" ym={ym} onChange={pick} />}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack gap="xs" style={styles.head}>
          <Text variant="headline2" weight="bold" color="inkStrong" accessibilityRole="header">
            {view.sentence}
          </Text>
          {view.avgLine ? (
            <Text variant="label2" color="inkMuted">
              {view.avgLine.lead ? (
                <Text variant="label2" weight="medium" color="brand">
                  {view.avgLine.lead}
                </Text>
              ) : null}
              {view.avgLine.lead ? ` · ${view.avgLine.rest}` : view.avgLine.rest}
            </Text>
          ) : null}
          {pace && pace.previous > 0 ? (
            <Text variant="label2" weight="medium" color={pace.saved >= 0 ? 'positive' : 'negative'}>
              {`지난달 1~${pace.until}일보다 ${wonUnit(Math.abs(pace.saved))} ${pace.saved >= 0 ? '덜' : '더'} 썼어요`}
            </Text>
          ) : null}
          {pace && isQuiet(pace) ? (
            <Text variant="label2" color="inkMuted">
              {quietSentence(pace.until)}
            </Text>
          ) : null}
        </Stack>

        {view.noBars ? null : (
          <MonthBars bars={view.bars} average={view.avg?.amount ?? null} onPick={pick} />
        )}

        {view.change && changeCat ? (
          <Row gap="sm" style={[styles.pill, { backgroundColor: c.fillSoft }]}>
            <CategoryIcon
              icon={changeCat.icon}
              tint={changeCat.tint}
              tintSoft={changeCat.tintSoft}
              size={20}
              round="pill"
            />
            <Text
              variant="caption1"
              weight="medium"
              color={view.change.diff > 0 ? 'negative' : 'positive'}
              numberOfLines={1}
              style={styles.pillText}
            >
              {changeSentence(view.change, changeCat.label)}
            </Text>
          </Row>
        ) : null}

        {empty ? null : (
          <Row gap="sm" style={styles.chips}>
            <Chip
              label="카테고리"
              selected={tab === 'category'}
              onPress={() => setTab('category')}
            />
            <Chip label="가게" selected={tab === 'store'} onPress={() => setTab('store')} />
            {tab === 'category' ? (
              <View style={styles.manage}>
                <TextButton label="관리" size="small" color="inkMuted" onPress={() => router.push('/categories')} />
              </View>
            ) : null}
          </Row>
        )}

        {empty ? (
          view.chosen.beforeStart && view.first && view.first > ym ? (
            <EmptyState
              inline
              icon={<IconChart size={28} color={c.inkMuted} />}
              title={`${monthShort(view.first)}부터 기록이 있어요`}
              body="그 전 달은 보여 줄 기록이 없어요"
              actionLabel={`${monthShort(view.first)} 리포트 보기`}
              onAction={() => pick(view.first as string)}
            />
          ) : view.chosen.beforeStart ? (
            <EmptyState
              inline
              icon={<IconChart size={28} color={c.inkMuted} />}
              title="아직 기록이 없어요"
              body="지출을 기록하면 카테고리와 가게별로 모여요"
            />
          ) : null
        ) : (
          <View style={[styles.card, { backgroundColor: c.fillSoft }]}>
            {tab === 'category' ? (
              view.byCategory.map((row) => {
                const cat = findCategory(categories, row.key);

                return (
                  <ListRow
                    key={row.key}
                    leading={
                      <CategoryIcon
                        icon={cat.icon}
                        tint={cat.tint}
                        tintSoft={cat.tintSoft}
                        round="pill"
                      />
                    }
                    title={cat.label}
                    subtitle={`${row.count}건`}
                    trailing={<Amount row={row} />}
                    onPress={() => openCategory(row.key)}
                  />
                );
              })
            ) : (
              <>
                {view.stores.top.map(storeRow)}
                {view.stores.rest.length > 0 && !openRest ? (
                  <ListRow
                    leading={
                      <IconBadge tone="fill" round="pill">
                        <Text variant="label1" weight="bold" color="inkSoft">
                          +{view.stores.rest.length}
                        </Text>
                      </IconBadge>
                    }
                    title={`나머지 가게 ${view.stores.rest.length}곳`}
                    subtitle={`${view.stores.rest.reduce((n, r) => n + r.count, 0)}건`}
                    trailing={
                      <Stack style={styles.amount}>
                        <NumText variant="body2" weight="bold" color="ink">
                          {wonUnit(view.stores.rest.reduce((n, r) => n + r.amount, 0))}
                        </NumText>
                        <Text variant="caption1" color="inkMuted">
                          펼치기
                        </Text>
                      </Stack>
                    }
                    onPress={() => setOpenRest(true)}
                  />
                ) : null}
                {openRest ? view.stores.rest.map(storeRow) : null}
                {view.stores.unnamed ? (
                  <ListRow
                    leading={<CategoryIcon icon="wallet" round="pill" />}
                    title="가게 이름 없이 적은 기록"
                    subtitle={`${view.stores.unnamed.count}건`}
                    trailing={<Amount row={view.stores.unnamed} />}
                  />
                ) : null}
              </>
            )}
          </View>
        )}

        <View style={styles.more}>
          <Band />
          {fixedTotal > 0 ? (
            <ListRow
              title="고정 지출"
              subtitle={`${monthShort(ym)} ${wonUnit(fixedSpent)} 나감 · 지출의 ${fixedShare}% · 매월 ${wonUnit(fixedTotal)}`}
              trailing={<IconChevronRight size={16} color={c.inkFaint} />}
              onPress={() => router.push('/recurring')}
            />
          ) : null}
          <ListRow
            title="월 결산 보기"
            subtitle="아낀 돈과 무지출 일수를 한 장에 모았어요"
            trailing={<IconChevronRight size={16} color={c.inkFaint} />}
            onPress={() => router.push('/monthly')}
          />
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: screenPadding,
    paddingTop: space.xl,
    paddingBottom: space['5xl'],
  },
  head: { paddingTop: space.md },
  pill: {
    alignSelf: 'flex-start',
    alignItems: 'center',
    marginTop: space['2xl'],
    paddingVertical: space.sm,
    paddingLeft: space.sm,
    paddingRight: space.lg,
    borderRadius: radius.pill,
    maxWidth: '100%',
  },
  pillText: { flexShrink: 1 },
  chips: { paddingTop: space['3xl'], paddingBottom: space.xl },
  card: { borderRadius: radius.card, paddingHorizontal: space.xl },
  amount: { alignItems: 'flex-end' },
  manage: { flex: 1, alignItems: 'flex-end' },
  more: { paddingTop: space['4xl'], gap: space.md },
});
