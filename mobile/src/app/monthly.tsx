import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { filterMonth, monthKey } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import {
  avgSpendPerSpendingDay,
  currentStreak,
  noSpendDaysInMonth,
  noSpendSavings,
  usePendingDay,
} from '@/features/mission';
import { biggestJump, headline, monthlyReport, TrendChart } from '@/features/report';
import { monthHeading, shiftMonth, signedPercent, withParticle, won, wonUnit } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  Band,
  Button,
  CategoryIcon,
  EmptyState,
  IconChart,
  ListRow,
  MonthPager,
  Note,
  NumText,
  ProgressBar,
  Row,
  ScreenHeader,
  SectionHeader,
  Stack,
  Summary,
  Text,
} from '@/shared/ui';

export default function MonthlyReportScreen() {
  const c = useColors();
  const transactions = useLedger((s) => s.transactions);
  const pending = usePendingDay();
  const categories = useCategories();
  // 결산은 끝난 달 이야기다. 진행 중인 달을 먼저 보여 주면 「아낀 돈」이 확정처럼 읽힌다.
  const [ym, setYm] = useState(() => shiftMonth(monthKey(new Date()), -1));

  const view = useMemo(() => {
    const today = new Date();
    const report = monthlyReport(transactions, ym);
    const noSpend = noSpendDaysInMonth(transactions, ym, today, pending);
    const prevYm = shiftMonth(ym, -1);

    return {
      report,
      noSpend,
      prevNoSpend: noSpendDaysInMonth(transactions, prevYm, today, pending),
      savings: noSpendSavings(filterMonth(transactions, ym), noSpend),
      avgDaily: avgSpendPerSpendingDay(filterMonth(transactions, ym)),
      streak: currentStreak(transactions, today, pending),
      jump: biggestJump(report.categories),
    };
  }, [transactions, pending, ym]);

  const { report } = view;
  const saved = report.saved > 0;
  const empty = !transactions.some((t) => t.date.startsWith(ym));
  const scope = report.running ? '지난달 같은 기간' : '지난달';

  const stat = (label: string, value: string, meta: string) => (
    <Stack gap="xxs" style={styles.stat}>
      <Text variant="label2" color="inkMuted">
        {label}
      </Text>
      <NumText variant="headline2" weight="bold">
        {value}
      </NumText>
      <Text variant="caption1" color="inkFaint">
        {meta}
      </Text>
    </Stack>
  );

  const notes = [
    view.jump
      ? `${withParticle(findCategory(categories, view.jump.categoryId).label, '이', '가')} ${scope}보다 ${view.jump.delta}% 늘었어요`
      : null,
    view.streak > 0 ? `연속 무지출 ${view.streak}일째 · 다음 달 미션으로 이어가 보세요` : null,
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <>
      <ScreenHeader title="월 결산" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <MonthPager ym={ym} onChange={setYm} />

        {empty ? (
          <EmptyState
            icon={<IconChart size={28} color={c.inkMuted} />}
            title={`${monthHeading(ym)}에 기록이 없어요`}
            body={'어디에 얼마를 썼는지 한 장으로 정리해요\n이 달에 기록을 남겨 주세요'}
          />
        ) : (
          <>
            <Summary
              label="지출"
              value={won(report.expense)}
              caption={headline(report)}
              captionColor={saved ? 'positive' : 'inkMuted'}
            >
              <TrendChart points={report.trend} />
            </Summary>

            <Band />

            <Row gap="xl" style={styles.stats}>
              {stat('무지출', `${view.noSpend}일`, `지난달 ${view.prevNoSpend}일`)}
              {stat(
                '추정 절약',
                view.savings ? wonUnit(view.savings.amount) : '—',
                view.savings ? '무지출 날 × 평소 하루' : '기록 더 필요',
              )}
              {stat('하루 평균', wonUnit(view.avgDaily), '쓴 날 기준')}
            </Row>

            <Band thin />

            {report.categories.length > 0 ? (
              <SectionHeader first title="많이 쓴 카테고리" meta={report.running ? '지난달 같은 기간 대비' : '전월 대비'} />
            ) : null}
            {report.categories.map((row) => {
              const cat = findCategory(categories, row.categoryId);

              return (
                <ListRow
                  key={row.categoryId}
                  leading={<CategoryIcon icon={cat.icon} tint={cat.tint} tintSoft={cat.tintSoft} />}
                  title={cat.label}
                  subtitle={[`${row.share}%`, row.delta != null ? signedPercent(row.delta) : row.first ? '처음' : null].filter(Boolean).join(' · ')}
                  value={wonUnit(row.amount)}
                  below={<ProgressBar value={row.share / 100} height={space.xs} color={cat.tint} />}
                />
              );
            })}

            {notes ? <Note>{notes}</Note> : null}
          </>
        )}
      </ScrollView>

      {empty ? null : (
        <ActionArea row>
          <Button
            label="미션 만들기"
            variant="secondary"
            style={styles.half}
            onPress={() => router.push('/missions')}
          />
          <Button label="결산 공유" style={styles.half} onPress={() => router.push('/share')} />
        </ActionArea>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
  stats: { alignItems: 'flex-start', paddingVertical: space['4xl'] },
  stat: { flex: 1, minWidth: 0 },
  half: { flex: 1 },
});
