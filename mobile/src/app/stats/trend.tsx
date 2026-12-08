import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { monthKey } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { noSpendDaysInMonth } from '@/features/mission';
import { monthlyReport, TrendChart, trendBy, type TrendSpan } from '@/features/report';
import { monthLabel, percent, won, wonUnit } from '@/shared/lib/format';
import { screenPadding, space } from '@/shared/theme';
import {
  Band,
  DetailRow,
  ScreenHeader,
  SectionHeader,
  Segmented,
  type SegmentItem,
  Stack,
  Summary,
  Text,
} from '@/shared/ui';

const SPANS: SegmentItem<TrendSpan>[] = [
  { value: 'month', label: '6개월' },
  { value: 'quarter', label: '분기' },
  { value: 'year', label: '연간' },
];

const SPAN_LABEL: Record<TrendSpan, string> = {
  month: '월별 지출 추이',
  quarter: '분기별 지출',
  year: '연간 지출',
};

const PEAK_LABEL: Record<TrendSpan, string> = {
  month: '가장 많이 쓴 달',
  quarter: '가장 많이 쓴 분기',
  year: '가장 많이 쓴 해',
};

export default function StatsTrend() {
  const transactions = useLedger((s) => s.transactions);
  const [span, setSpan] = useState<TrendSpan>('month');
  const ym = monthKey(new Date());

  const view = useMemo(() => {
    const report = monthlyReport(transactions, ym);
    const points = trendBy(transactions, ym, span);
    const total = points.reduce((sum, p) => sum + p.expense, 0);

    return {
      report,
      points,
      average: Math.round(total / points.filter((p) => p.expense > 0).length || 0),
      noSpend: noSpendDaysInMonth(transactions, ym, new Date()),
    };
  }, [transactions, ym, span]);

  const saved = view.report.saved > 0;
  const comparable = view.report.prevExpense > 0;

  return (
    <>
      <ScreenHeader title="지출 추이" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Segmented items={SPANS} value={span} onChange={setSpan} />

        <Stack style={styles.summary}>
          <Summary label={SPAN_LABEL[span]} value={won(view.points[view.points.length - 1].expense)}>
            <TrendChart points={view.points} />
          </Summary>
        </Stack>

        <Band />

        <SectionHeader first title="이번 달" />
        <Stack gap="xs" style={styles.compare}>
          <Text
            variant="body2"
            weight="medium"
            color={comparable ? (saved ? 'positive' : 'negative') : 'ink'}
          >
            {comparable
              ? `지난달보다 ${wonUnit(view.report.saved)} ${saved ? '덜' : '더'} 썼어요`
              : '지난달과 비교할 수 없어요 · 지난달 기록이 없어요'}
          </Text>
          <Text variant="label2" color="inkMuted">
            {comparable
              ? `${Math.abs(percent(view.report.saved, view.report.prevExpense))}% ${saved ? '감소' : '증가'} · 무지출 ${view.noSpend}일`
              : `이번 달 무지출 ${view.noSpend}일`}
          </Text>
        </Stack>

        <Band thin />

        <SectionHeader first title="평균" meta={`${monthLabel(new Date())} 기준`} />
        <DetailRow label="기간 평균" value={wonUnit(view.average)} />
        <DetailRow
          label={PEAK_LABEL[span]}
          value={wonUnit(Math.max(...view.points.map((p) => p.expense)))}
          divider
        />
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
  summary: { paddingTop: space['3xl'] },
  compare: { paddingBottom: space['4xl'] },
});
