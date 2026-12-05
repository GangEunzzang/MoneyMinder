import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { monthKey } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { currentStreak, isNoSpendDay, noSpendDaysInMonth } from '@/features/mission';
import { monthHeading, toDateKey } from '@/shared/lib/format';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  Calendar,
  type DayCell,
  monthCells,
  MonthPager,
  Row,
  ScreenHeader,
  Stack,
  Summary,
  Text,
} from '@/shared/ui';

export default function MissionCalendar() {
  const c = useColors();
  const transactions = useLedger((s) => s.transactions);
  const [ym, setYm] = useState(() => monthKey(new Date()));

  const view = useMemo(() => {
    const today = new Date();
    const todayKey = toDateKey(today);
    const first = transactions.reduce<string | null>(
      (min, t) => (min == null || t.date < min ? t.date : min),
      null,
    );

    const cells = monthCells(ym, (key): Omit<DayCell, 'key' | 'day'> => {
      const future = key > todayKey;
      const before = first == null || key < first;
      const quiet = !future && !before && isNoSpendDay(transactions, key);

      return { muted: future || before, filled: quiet, tone: 'violet' };
    });

    return {
      cells,
      noSpend: noSpendDaysInMonth(transactions, ym, today),
      streak: currentStreak(transactions, today),
    };
  }, [transactions, ym]);

  return (
    <>
      <ScreenHeader title="무지출 캘린더" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Row gap="xl" style={styles.top}>
          <View style={styles.half}>
            <Summary
              label={`${monthHeading(ym).slice(6)} 무지출`}
              value={String(view.noSpend)}
              unit="일"
              size="title3"
            />
          </View>
          <View style={styles.half}>
            <Summary label="지금 연속" value={String(view.streak)} unit="일" size="title3" />
          </View>
        </Row>

        <Band />

        <Stack gap="xl" style={styles.block}>
          <MonthPager ym={ym} onChange={setYm} />
          <Calendar
            cells={view.cells}
            footer={
              <Row gap="md" center>
                <View style={[styles.dot, { backgroundColor: c.brandFill }]} />
                <Text variant="caption1" color="inkMuted">
                  칠해진 날이 무지출에 성공한 날이에요
                </Text>
              </Row>
            }
          />
        </Stack>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  top: { alignItems: 'flex-start' },
  half: { flex: 1 },
  block: { paddingTop: space.xl },
  dot: { width: 8, height: 8, borderRadius: radius.xs },
});
