import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { monthKey } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { headline, monthlyReport } from '@/features/report';
import { percent, signedPercent, won } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  CategoryIcon,
  EmptyState,
  IconChart,
  IconChevronRight,
  ListRow,
  MonthPager,
  ProgressBar,
  ScreenHeader,
  SectionHeader,
  Summary,
  TextButton,
} from '@/shared/ui';

/** 랭킹에 몇 개까지 보여줄지. 그 아래는 "기타"로 접히는 게 아니라 그냥 안 보여준다. */
const RANK_LIMIT = 6;

export default function StatsScreen() {
  const c = useColors();
  const categories = useCategories();
  const transactions = useLedger((s) => s.transactions);
  const categoryBudgets = useLedger((s) => s.categoryBudgets);
  const [ym, setYm] = useState(() => monthKey(new Date()));

  const report = useMemo(
    () => monthlyReport(transactions, ym, RANK_LIMIT),
    [transactions, ym],
  );

  const tone =
    report.prevExpense <= 0 || report.saved === 0
      ? 'inkMuted'
      : report.saved > 0
        ? 'positive'
        : 'negative';

  return (
    <>
      <ScreenHeader
        title="리포트"
        right={<TextButton label="추이" size="small" onPress={() => router.push('/stats/trend')} />}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <MonthPager ym={ym} onChange={setYm} />

        <Summary
          label="지출"
          value={won(report.expense)}
          caption={headline(report)}
          captionColor={tone}
        />

        <Band />

        <SectionHeader first title="카테고리" meta={`${report.categories.length}개`} />

        {report.categories.length === 0 ? (
          <EmptyState
            inline
            icon={<IconChart size={28} color={c.inkMuted} />}
            title="이 달에는 지출 기록이 없어요"
            body={'지출을 카테고리별로 모아 보여드려요\n지출을 기록해 주세요'}
          />
        ) : (
          report.categories.map((row) => {
            const cat = findCategory(categories, row.categoryId);
            const limit = categoryBudgets[row.categoryId] ?? 0;
            const over = limit > 0 && row.amount > limit;
            // 예산을 넣은 카테고리는 총액 비중이 아니라 소진율을 보여준다. 비중만으로는 잘 쓴 건지 판단할 수 없다.
            const usage =
              limit > 0
                ? `예산 ${won(limit)}원 중 ${percent(row.amount, limit)}%`
                : `${row.share}%`;

            return (
              <ListRow
                key={row.categoryId}
                leading={<CategoryIcon icon={cat.icon} tint={cat.tint} tintSoft={cat.tintSoft} />}
                title={cat.label}
                subtitle={
                  row.delta != null ? `${usage} · 전월 대비 ${signedPercent(row.delta)}` : usage
                }
                value={`${won(row.amount)}원`}
                valueColor={over ? 'negative' : 'ink'}
                below={
                  <ProgressBar
                    value={limit > 0 ? row.amount / limit : row.share / 100}
                    height={space.xs}
                    color={over ? 'negative' : cat.tint}
                  />
                }
              />
            );
          })
        )}

        <View style={styles.more}>
          <Band />
          <ListRow
            title="월 결산 보기"
            subtitle="아낀 돈 · 무지출 일수까지 한 장으로"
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
    paddingBottom: space['5xl'],
  },
  more: { paddingTop: space['4xl'], gap: space.md },
});
