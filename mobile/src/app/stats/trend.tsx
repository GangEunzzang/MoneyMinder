import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { filterMonth, monthKey, sumExpense } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { noSpendDaysInMonth } from '@/features/mission';
import { monthlyReport, TrendChart } from '@/features/report';
import { monthLabel, percent, shiftMonth, won, wonUnit } from '@/shared/lib/format';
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

type Span = 'month' | 'quarter' | 'year';

const SPANS: SegmentItem<Span>[] = [
  { value: 'month', label: '6개월' },
  { value: 'quarter', label: '분기' },
  { value: 'year', label: '연간' },
];

const SPAN_LABEL: Record<Span, string> = {
  month: '월별 지출 추이',
  quarter: '분기별 지출',
  year: '연간 지출',
};

/** 분기·연간은 6개월 추이를 묶어서 본다. 막대 개수가 아니라 묶는 단위가 달라진다. */
const GROUP: Record<Span, number> = { month: 1, quarter: 3, year: 12 };

export default function StatsTrend() {
  const transactions = useLedger((s) => s.transactions);
  const [span, setSpan] = useState<Span>('month');
  const ym = monthKey(new Date());

  const view = useMemo(() => {
    const report = monthlyReport(transactions, ym);
    const size = GROUP[span];
    const points = Array.from({ length: 6 }, (_, i) => {
      const offset = (5 - i) * size;
      const start = shiftMonth(ym, -offset - size + 1);
      let expense = 0;
      for (let m = 0; m < size; m += 1) {
        expense += sumExpense(filterMonth(transactions, shiftMonth(start, m)));
      }

      return { ym: start, expense, current: offset === 0 };
    });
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
          <Summary label={SPAN_LABEL[span]} value={won(view.report.expense)}>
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
              : '지난달 기록이 없어 비교할 수 없어요'}
          </Text>
          <Text variant="label2" color="inkMuted">
            {comparable
              ? `${Math.abs(percent(view.report.saved, view.report.prevExpense))}% ${saved ? '감소' : '증가'} · 무지출 ${view.noSpend}일의 힘이에요`
              : `이번 달 무지출 ${view.noSpend}일`}
          </Text>
        </Stack>

        <Band />

        <SectionHeader first title="평균" meta={`${monthLabel(new Date())} 기준`} />
        <DetailRow label="기간 평균" value={wonUnit(view.average)} />
        <DetailRow
          label="가장 많이 쓴 달"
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
