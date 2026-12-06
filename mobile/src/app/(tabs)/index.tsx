import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { useAppState } from '@/entities/app/store';
import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { useRecurring } from '@/entities/recurring/store';
import {
  filterMonth,
  monthKey,
  sumExpense,
  txnMeta,
  txnTitle,
} from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { useReviewCount } from '@/features/capture';
import {
  currentStreak,
  longestStreak,
  startOfWeek,
  StreakCard,
  weekProgress,
} from '@/features/mission';
import { nextAutoCharge, type Upcoming } from '@/features/recurring';
import { monthPace } from '@/features/report';
import { ServerBanner } from '@/features/sync';
import {
  dateHeading,
  monthLabel,
  percent,
  signedWon,
  weekdayIndex,
  won,
  wonUnit,
} from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  AmountText,
  Band,
  FAB,
  IconBell,
  IconButton,
  ListRow,
  NumText,
  ProgressBar,
  Row,
  ScreenHeader,
  SectionHeader,
  Snackbar,
  Stack,
  Text,
} from '@/shared/ui';

/** "오늘/내일"은 날짜보다 먼저 읽힌다. 3일 밖은 날짜가 더 쓸모 있다. */
function chargeLabel(u: Upcoming): string {
  if (u.daysLeft === 0) return '오늘';
  if (u.daysLeft === 1) return '내일';
  if (u.daysLeft <= 3) return `${u.daysLeft}일 뒤`;

  return dateHeading(u.date);
}

export default function HomeScreen() {
  const c = useColors();
  const transactions = useLedger((s) => s.transactions);
  const categories = useCategories();
  const captureCount = useReviewCount();
  const methods = usePaymentMethods((s) => s.methods);
  const recurring = useRecurring((s) => s.items);
  const budget = useLedger((s) => s.budget);
  const nickname = useAppState((s) => s.nickname);
  const alerted = useAppState((s) => s.budgetAlerted);
  const alertBudget = useAppState((s) => s.alertBudget);

  const view = useMemo(() => {
    const today = new Date();
    const ym = monthKey(today);
    const spent = sumExpense(filterMonth(transactions, ym));
    const { done } = weekProgress(transactions, startOfWeek(today), today);

    return {
      spent,
      left: budget - spent,
      ratio: budget > 0 ? spent / budget : 0,
      pace: monthPace(transactions, ym, today),
      streak: currentStreak(transactions, today),
      longest: longestStreak(transactions, today),
      week: done,
      todayIndex: weekdayIndex(today),
      recent: transactions.slice(0, 4),
      charge: nextAutoCharge(recurring, today),
      methodName: new Map(methods.map((m) => [m.id, m.name])),
      ym,
      month: monthLabel(today),
    };
  }, [transactions, budget, methods, recurring]);

  const over = view.left < 0;
  const warnBudget = over && budget > 0 && !alerted.includes(view.ym);

  return (
    <>
      <ScreenHeader
        variant="display"
        title={`${nickname}님`}
        right={
          <IconButton label="알림" onPress={() => router.push('/notifications')}>
            <IconBell size={24} color={c.ink} />
          </IconButton>
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack gap="xl" style={styles.block}>
          <Stack>
            <Text variant="label1" weight="medium" color="inkMuted">
              {view.month} 지출
            </Text>
            <AmountText value={won(view.spent)} size="title2Soft" />
            {view.pace.previous > 0 ? (
              <Text
                variant="label2"
                weight="medium"
                color={view.pace.saved >= 0 ? 'positive' : 'negative'}
              >
                지난달 같은 기간보다 {wonUnit(view.pace.saved)}{' '}
                {view.pace.saved >= 0 ? '덜' : '더'} 쓰는 중
              </Text>
            ) : null}
          </Stack>
          <ProgressBar value={view.ratio} color={over ? 'negative' : 'brandFill'} />
          <Row between>
            <Text variant="label2" color="inkMuted">
              예산 {wonUnit(budget)}의 {percent(view.spent, budget)}%
            </Text>
            <NumText variant="label2" weight="bold" color={over ? 'negative' : 'ink'}>
              {over ? `${wonUnit(view.left)} 초과` : `${wonUnit(view.left)} 남음`}
            </NumText>
          </Row>
          {/* 자동기록은 아무것도 안 사도 지출을 남기고 그날 무지출을 깬다. 끊기기 전에 말한다. */}
          {view.charge ? (
            <Text variant="label2" color="inkMuted" numberOfLines={1}>
              {chargeLabel(view.charge)} · {view.charge.recurring.name}{' '}
              {wonUnit(view.charge.recurring.amount)} 자동기록
            </Text>
          ) : null}
          {captureCount > 0 ? (
            <Text
              variant="label2"
              weight="medium"
              color="brand"
              accessibilityRole="link"
              onPress={() => router.push('/capture/inbox')}
            >
              자동기록 {captureCount}건을 확인해주세요
            </Text>
          ) : null}
          <ServerBanner />
        </Stack>

        <Band />

        <Stack style={styles.block}>
          <StreakCard
            streak={view.streak}
            longest={view.longest}
            week={view.week}
            todayIndex={view.todayIndex}
            onVerify={() => router.push('/mission')}
          />
        </Stack>

        <Band />

        <Stack style={styles.list}>
          <SectionHeader
            title="최근 기록"
            meta="전체"
            first
            onPressMeta={() => router.push('/history')}
          />
          {view.recent.length === 0 ? (
            <Text variant="body2" color="inkMuted" style={styles.empty}>
              아직 기록이 없어요. 아래 ＋로 3초 만에 남겨보세요.
            </Text>
          ) : (
            view.recent.map((t) => {
              const cat = findCategory(categories, t.categoryId);

              return (
                <ListRow
                  key={t.id}
                  leading={<MerchantIcon merchant={t.merchant} category={cat} />}
                  title={txnTitle(t, cat.label)}
                  subtitle={txnMeta(t, cat.label, view.methodName.get(t.paymentMethodId ?? ''))}
                  value={signedWon(t.type === 'expense' ? -t.amount : t.amount)}
                  valueColor={t.type === 'income' ? 'positive' : 'ink'}
                  onPress={() => router.push(`/transaction/${t.id}`)}
                />
              );
            })
          )}
        </Stack>
      </ScrollView>

      <Snackbar
        visible={warnBudget}
        offset={FAB + space['3xl']}
        heading={`${view.month} 예산을 넘겼어요`}
        description="무지출로 다시 균형을 맞춰볼까요?"
        actionLabel="무지출 도전"
        onDismiss={() => alertBudget(view.ym)}
        onAction={() => {
          alertBudget(view.ym);
          router.push('/mission');
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: FAB + space['6xl'] },
  block: { paddingVertical: space['4xl'] },
  list: { paddingTop: space.md },
  empty: { paddingVertical: space.xl },
});
