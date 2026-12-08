import { router } from 'expo-router';
import { type ReactNode, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useAppState } from '@/entities/app/store';
import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { useRecurring } from '@/entities/recurring/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import {
  filterMonth,
  monthKey,
  sumExpense,
  toDateKey,
  txnMeta,
  txnTitle,
} from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { useReviewCount } from '@/features/capture';
import {
  currentStreak,
  longestStreak,
  startOfWeek,
  WeekDots,
  weekProgress,
} from '@/features/mission';
import { nextAutoCharge, type Upcoming } from '@/features/recurring';
import { dailyAllowance, daysLeftInMonth, monthPace } from '@/features/report';
import { ServerBanner } from '@/features/sync';
import {
  dateHeading,
  monthLabel,
  percent,
  signedWon,
  weekdayIndex,
  wonUnit,
} from '@/shared/lib/format';
import { type ColorName, radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  Button,
  FAB,
  IconBell,
  IconButton,
  IconClock,
  IconFlame,
  IconReceipt,
  IconWallet,
  ListRow,
  NumText,
  PressOverlay,
  ProgressBar,
  Row,
  ScreenHeader,
  Snackbar,
  Stack,
  Text,
  TextButton,
} from '@/shared/ui';

/** 홈 블록은 모두 자기 메뉴로 이어진다. 눌림 표시는 목록 행(ListRow)과 같다. */
function Tap({
  label,
  to,
  children,
}: {
  label: string;
  to: Parameters<typeof router.push>[0];
  children: ReactNode;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => router.push(to)}>
      {({ pressed }) => (
        <>
          <PressOverlay pressed={pressed} strength="light" radius={radius.card} bleed={space.xl} />
          {children}
        </>
      )}
    </Pressable>
  );
}

/** "오늘/내일"은 날짜보다 먼저 읽힌다. 3일 밖은 날짜가 더 쓸모 있다. */
function chargeLabel(u: Upcoming): string {
  if (u.daysLeft === 0) return '오늘';
  if (u.daysLeft === 1) return '내일';
  if (u.daysLeft <= 3) return `${u.daysLeft}일 뒤`;

  return dateHeading(u.date);
}

function BudgetLine({
  icon,
  label,
  value,
  color = 'ink',
  to,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  color?: ColorName;
  to: Parameters<typeof router.push>[0];
}) {
  return (
    <Tap label={`${label} ${value}`} to={to}>
      <Row gap="xl" py="lg">
        {icon}
        <Text variant="body2" color="inkSoft" style={styles.fill}>
          {label}
        </Text>
        <NumText variant="body2" weight="bold" color={color}>
          {value}
        </NumText>
      </Row>
    </Tap>
  );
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
    const todayKey = toDateKey(today);
    const spent = sumExpense(filterMonth(transactions, ym));
    const spentToday = sumExpense(transactions.filter((t) => t.date === todayKey));
    const { done } = weekProgress(transactions, startOfWeek(today), today);

    return {
      spent,
      spentToday,
      left: budget - spent,
      ratio: budget > 0 ? spent / budget : 0,
      allowance: dailyAllowance({ budget, spent, spentToday, today }),
      daysLeft: daysLeftInMonth(today),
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

  const hasBudget = budget > 0;
  const over = view.left < 0;
  const warnBudget = over && hasBudget && !alerted.includes(view.ym);
  const keeping = view.spentToday === 0;

  return (
    <View style={styles.fill}>
      <ScreenHeader
        variant="display"
        title={`${nickname}님`}
        right={
          <IconButton label="알림" onPress={() => router.push('/notifications')}>
            <IconBell size={22} color={c.ink} />
          </IconButton>
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ServerBanner />

        <View style={styles.first}>
          <Stack gap="3xl">
            <Tap label={`무지출 ${view.streak}일째, 최장 ${view.longest}일`} to="/mission">
              <Stack gap="3xl">
                <Row gap="md">
                  <IconFlame size={24} color={c.brand} />
                  <Text variant="headline2" weight="bold" color="inkStrong" style={styles.fill}>
                    무지출{' '}
                    <Text variant="headline2" weight="bold" color="brand">
                      {view.streak}일째
                    </Text>
                  </Text>
                  <Text variant="label1" color="inkMuted">
                    최장 {view.longest}일
                  </Text>
                </Row>
                <WeekDots week={view.week} todayIndex={view.todayIndex} />
              </Stack>
            </Tap>
            <Row
              between
              gap="xl"
              style={[styles.strip, { backgroundColor: keeping ? c.brandSoft : c.fillSoft }]}
            >
              <Text variant="label1" color="inkSoft" style={styles.fill}>
                {keeping ? '오늘은 아직 지출이 없어요' : '오늘은 지출이 있어요'}
              </Text>
              <Button
                label={keeping ? '오늘 인증하기' : '미션 보기'}
                variant={keeping ? 'primary' : 'secondary'}
                size="small"
                onPress={() => router.push('/mission')}
              />
            </Row>
          </Stack>
        </View>

        <Band />

        <View style={styles.block}>
          {hasBudget ? (
            <Tap label={`${view.month} 예산 ${percent(view.spent, budget)}% 사용, 예산 보기`} to="/budget">
              <Row between gap="xl">
                <Text variant="headline2" weight="bold" color="inkStrong">
                  {view.month} 예산
                </Text>
                <Text variant="label1" color="inkMuted">
                  {view.daysLeft}일 남음
                </Text>
              </Row>
              <Stack gap="md" style={styles.bar}>
                <ProgressBar
                  value={view.ratio}
                  height={space.sm}
                  color={over ? 'negative' : 'brandFill'}
                />
                <Text variant="label2" color="inkMuted">
                  예산 {wonUnit(budget)}의 {percent(view.spent, budget)}%
                </Text>
              </Stack>
            </Tap>
          ) : (
            <Row between gap="xl">
              <Text variant="headline2" weight="bold" color="inkStrong">
                {view.month} 지출
              </Text>
              <TextButton label="예산 정하기" size="small" onPress={() => router.push('/budget')} />
            </Row>
          )}
          <Stack style={styles.lines}>
            <BudgetLine
              icon={<IconReceipt size={20} color={c.inkSoft} />}
              label="쓴 돈"
              value={wonUnit(view.spent)}
              to="/history"
            />
            {hasBudget ? (
              <BudgetLine
                icon={<IconWallet size={20} color={c.inkSoft} />}
                label={over ? '넘긴 예산' : '남은 예산'}
                value={wonUnit(view.left)}
                color={over ? 'negative' : 'ink'}
                to="/budget"
              />
            ) : null}
            {view.allowance != null ? (
              <BudgetLine
                icon={<IconClock size={20} color={c.inkSoft} />}
                label="오늘 쓸 수 있는 돈"
                value={wonUnit(view.allowance)}
                color="brand"
                to="/budget"
              />
            ) : null}
          </Stack>
          <Stack gap="sm">
            {view.pace.previous > 0 ? (
              <Text
                variant="label2"
                weight="medium"
                color={view.pace.saved >= 0 ? 'positive' : 'negative'}
                accessibilityRole="link"
                onPress={() => router.push('/stats/trend')}
              >
                지난달 같은 기간보다 {wonUnit(view.pace.saved)}{' '}
                {view.pace.saved >= 0 ? '덜' : '더'} 쓰는 중
              </Text>
            ) : null}
            {/* 자동기록은 아무것도 안 사도 지출을 남기고 그날 무지출을 깬다. 끊기기 전에 말한다. */}
            {view.charge ? (
              <Text
                variant="label2"
                color="inkMuted"
                numberOfLines={1}
                accessibilityRole="link"
                onPress={() => router.push('/recurring')}
              >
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
                자동기록 {captureCount}건을 확인해 주세요
              </Text>
            ) : null}
          </Stack>
        </View>

        <Band />

        <View style={styles.last}>
          <Row between gap="xl">
            <Text variant="headline2" weight="bold" color="inkStrong">
              최근 기록
            </Text>
            <TextButton label="전체" size="small" color="inkMuted" onPress={() => router.push('/history')} />
          </Row>
          {view.recent.length === 0 ? (
            <Text variant="body2" color="inkMuted" style={styles.empty}>
              아직 기록이 없어요. 아래 ＋로 3초 만에 남겨 보세요.
            </Text>
          ) : (
            <Stack style={styles.rows}>
              {view.recent.map((t) => {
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
              })}
            </Stack>
          )}
        </View>
      </ScrollView>

      <Snackbar
        visible={warnBudget}
        offset={FAB + space['3xl']}
        heading={`${view.month} 예산을 넘겼어요`}
        description="남은 날은 무지출로 지출을 줄여 보세요"
        actionLabel="무지출 도전"
        onDismiss={() => alertBudget(view.ym)}
        onAction={() => {
          alertBudget(view.ym);
          router.push('/mission');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: screenPadding, paddingBottom: FAB + space['6xl'] },
  first: { paddingBottom: space['4xl'] },
  block: { paddingVertical: space['4xl'] },
  last: { paddingTop: space['4xl'] },
  strip: { padding: space.xl, paddingLeft: space['3xl'], borderRadius: radius.lg },
  bar: { paddingTop: space['3xl'] },
  lines: { paddingVertical: space.md },
  rows: { paddingTop: space.xs },
  empty: { paddingTop: space.xl },
});
