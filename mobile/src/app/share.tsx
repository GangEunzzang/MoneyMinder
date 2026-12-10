import { useMemo, useState } from 'react';
import { ScrollView, Share, StyleSheet } from 'react-native';

import { useAppState } from '@/entities/app/store';
import { filterMonth, monthKey } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { longestStreak, noSpendDaysInMonth, noSpendSavings, usePendingDay } from '@/features/mission';
import { headline, monthlyReport } from '@/features/report';
import { won } from '@/shared/lib/format';
import { type ColorName, DEEP_TINTS, screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  ColorPick,
  Button,
  HeroCard,
  ToggleRow,
  NumText,
  Row,
  ScreenHeader,
  Stack,
  Text,
} from '@/shared/ui';

export default function ShareScreen() {
  const c = useColors();
  const transactions = useLedger((s) => s.transactions);
  const pending = usePendingDay();
  const [tone, setTone] = useState<ColorName>('brandFill');
  const recentColors = useAppState((st) => st.recentColors) as ColorName[];
  const rememberColor = useAppState((st) => st.rememberColor);
  // 공유 카드는 남에게 보이는 것 — 금액은 기본으로 가리고, 보여 줄지는 사용자가 고른다.
  const [showAmount, setShowAmount] = useState(false);

  const view = useMemo(() => {
    const today = new Date();
    const ym = monthKey(today);
    const noSpend = noSpendDaysInMonth(transactions, ym, today, pending);

    return {
      ym,
      report: monthlyReport(transactions, ym),
      noSpend,
      savings: noSpendSavings(filterMonth(transactions, ym), noSpend),
      streak: longestStreak(transactions, today, pending),
    };
  }, [transactions, pending]);

  const month = Number(view.ym.slice(5));
  const cardTone = { backgroundColor: c[tone] };

  /** 공유는 사용자가 스스로 보내는 것 — 앱이 대신 올리지 않는다. */
  const onShare = () =>
    Share.share({
      message: [
        `${month}월 가계부 결산`,
        headline(view.report),
        `무지출 ${view.noSpend}일 · 최장 스트릭 ${view.streak}일`,
        showAmount ? `총 지출 ${won(view.report.expense)}원` : null,
        '— MoneyMinder',
      ]
        .filter(Boolean)
        .join('\n'),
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
              {showAmount && view.report.prevExpense > 0 ? '지난달보다' : '이번 달'}
            </Text>
            <Text variant="title3" weight="bold" color="onColor">
              {!showAmount
                ? `무지출 ${view.noSpend}일 달성`
                : view.report.saved > 0
                  ? `${won(view.report.saved)}원 아꼈어요`
                  : `${won(view.report.expense)}원 썼어요`}
            </Text>
          </Stack>

          <Row gap="xl">
            {metric('무지출', `${view.noSpend}일`)}
            {metric('최장 스트릭', `${view.streak}일`)}
            {showAmount ? metric('총 지출', won(view.report.expense)) : null}
          </Row>

          <Text variant="caption1" weight="medium" color="onColorLow">
            MoneyMinder
          </Text>
        </HeroCard>

        <Stack style={styles.options}>
          <Stack gap="lg" style={styles.colorBlock}>
            <Text variant="body2" weight="medium">
              배경색
            </Text>
            <ColorPick
              value={tone}
              onChange={(next) => {
                setTone(next);
                rememberColor(next);
              }}
              choices={['brandFill', ...DEEP_TINTS]}
              suggested={recentColors.filter((k) => k === 'brandFill' || DEEP_TINTS.includes(k))}
              names={{ brandFill: '기본' }}
            />
          </Stack>
          <ToggleRow
            label="금액도 보여 주기"
            hint="끄면 무지출 일수만 보여요"
            on={showAmount}
            onChange={setShowAmount}
          />
          <Text variant="label2" color="inkMuted" style={styles.privacy}>
            결제처 · 결제수단은 카드에 넣지 않아요
          </Text>
        </Stack>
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
  options: { paddingTop: space['3xl'] },
  colorBlock: { paddingVertical: space.xl },
  privacy: { paddingTop: space.md },
});
