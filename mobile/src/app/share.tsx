import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet } from 'react-native';

import { filterMonth, monthKey } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { currentStreak, noSpendDaysInMonth, noSpendSavings } from '@/features/mission';
import { headline, monthlyReport } from '@/features/report';
import { won } from '@/shared/lib/format';
import { type ColorName, radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  Button,
  HeroCard,
  IconCheck,
  Note,
  NumText,
  Row,
  ScreenHeader,
  Stack,
  Text,
} from '@/shared/ui';

const TONES: { color: ColorName; label: string }[] = [
  { color: 'brandFill', label: '파랑' },
  { color: 'accentViolet', label: '보라' },
  { color: 'positive', label: '초록' },
  { color: 'caution', label: '주황' },
];

export default function ShareScreen() {
  const c = useColors();
  const transactions = useLedger((s) => s.transactions);
  const [tone, setTone] = useState<ColorName>('brandFill');

  const view = useMemo(() => {
    const today = new Date();
    const ym = monthKey(today);
    const noSpend = noSpendDaysInMonth(transactions, ym, today);

    return {
      ym,
      report: monthlyReport(transactions, ym),
      noSpend,
      savings: noSpendSavings(filterMonth(transactions, ym), noSpend),
      streak: currentStreak(transactions, today),
    };
  }, [transactions]);

  const month = Number(view.ym.slice(5));
  const cardTone = { backgroundColor: c[tone] };

  /** 공유는 사용자가 스스로 보내는 것 — 앱이 대신 올리지 않는다. */
  const onShare = () =>
    Share.share({
      message: [
        `${month}월 가계부 결산`,
        headline(view.report),
        `무지출 ${view.noSpend}일 · 최장 스트릭 ${view.streak}일`,
        `총 지출 ${won(view.report.expense)}원`,
        '— MoneyMinder',
      ].join('\n'),
    });

  const metric = (label: string, value: string) => (
    <Stack gap="xs" style={styles.metric}>
      <Text variant="caption1" color="onColorMid">
        {label}
      </Text>
      <NumText variant="body2" weight="bold" color="onColor">
        {value}
      </NumText>
    </Stack>
  );

  return (
    <>
      <ScreenHeader title="결산 공유" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <HeroCard gap="5xl" style={cardTone}>
          <Text variant="label2" weight="bold" color="onColorHigh">
            {month}월 가계부 결산
          </Text>

          <Stack gap="xs">
            <Text variant="label2" color="onColorHigh">
              {view.report.prevExpense > 0 ? '지난달보다' : '이번 달'}
            </Text>
            <Text variant="title3" weight="bold" color="onColor">
              {view.report.saved > 0
                ? `${won(view.report.saved)}원 아꼈어요`
                : `${won(view.report.expense)}원 썼어요`}
            </Text>
          </Stack>

          <Row gap="xl">
            {metric('무지출', `${view.noSpend}일`)}
            {metric('최장 스트릭', `${view.streak}일`)}
            {metric('총 지출', won(view.report.expense))}
          </Row>

          <Text variant="caption1" weight="medium" color="onColorLow">
            MoneyMinder
          </Text>
        </HeroCard>

        <Row gap="xl" style={styles.tones}>
          {TONES.map((t) => (
            <Pressable
              key={t.color}
              accessibilityRole="button"
              accessibilityLabel={`${t.label} 배경`}
              accessibilityState={{ selected: t.color === tone }}
              hitSlop={space.xs}
              onPress={() => setTone(t.color)}
              style={[styles.swatch, { backgroundColor: c[t.color] }]}
            >
              {t.color === tone ? <IconCheck size={20} color={c.onColor} /> : null}
            </Pressable>
          ))}
        </Row>
        <Note>색을 골라 카드 배경을 바꿀 수 있어요</Note>
      </ScrollView>

      <ActionArea>
        <Button label="공유하기" onPress={onShare} />
      </ActionArea>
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
  metric: { flex: 1, minWidth: 0 },
  tones: { paddingTop: space['5xl'] },
  swatch: {
    width: space['7xl'],
    height: space['7xl'],
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
