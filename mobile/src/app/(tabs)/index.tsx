import { router } from 'expo-router';
import { type ReactNode, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useAppState } from '@/entities/app/store';
import { useMissions } from '@/entities/mission/store';
import { findCategory } from '@/entities/category/model';
import { daysUntilBilling, monthlyTotal } from '@/entities/recurring/model';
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
  StreakTitle,
  streakLabel,
  WeekDots,
  weekProgress,
  usePendingDay,
} from '@/features/mission';
import { useUnread } from '@/features/notification';
import { nextAutoCharge, type Upcoming } from '@/features/recurring';
import { dailyAllowance, daysLeftInMonth, isQuiet, monthPace, quietSentence } from '@/features/report';
import { SetupCard } from '@/features/setup';
import { ServerBanner } from '@/features/sync';
import { SpaceHeader, useSpaceGroup } from '@/features/together';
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
  IconChevronRight,
  IconClock,
  IconReceipt,
  IconWallet,
  ListRow,
  NumText,
  PressOverlay,
  ProgressBar,
  Row,
  Snackbar,
  Stack,
  Text,
  TextButton,
} from '@/shared/ui';

import GroupHome from '../together/[id]';

const MONTHLY_BANNER_DAYS = 7;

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
  caption,
  value,
  color = 'ink',
  to,
}: {
  icon: ReactNode;
  label: string;
  caption?: string;
  value: string;
  color?: ColorName;
  to: Parameters<typeof router.push>[0];
}) {
  return (
    <Tap label={`${label} ${value}${caption ? `, ${caption}` : ''}`} to={to}>
      <Row gap="xl" py="lg">
        {icon}
        <Stack gap="xxs" style={styles.fill}>
          <Text variant="body2" color="inkSoft">
            {label}
          </Text>
          {caption ? (
            <Text variant="label2" color="inkMuted">
              {caption}
            </Text>
          ) : null}
        </Stack>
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
  const pending = usePendingDay();
  const categories = useCategories();
  const captureCount = useReviewCount();
  const methods = usePaymentMethods((s) => s.methods);
  const recurring = useRecurring((s) => s.items);
  const budget = useLedger((s) => s.budget);
  const alerted = useAppState((s) => s.budgetAlerted);
  const alertBudget = useAppState((s) => s.alertBudget);
  const confirmDay = useMissions((s) => s.confirmDay);
  const spaceGroup = useSpaceGroup();

  const view = useMemo(() => {
    const today = new Date();
    const ym = monthKey(today);
    const todayKey = toDateKey(today);
    const spent = sumExpense(filterMonth(transactions, ym));
    const spentToday = sumExpense(transactions.filter((t) => t.date === todayKey));
    const { done, spent: spentDays } = weekProgress(transactions, startOfWeek(today), today, pending);

    return {
      spent,
      spentToday,
      left: budget - spent,
      ratio: budget > 0 ? spent / budget : 0,
      allowance: dailyAllowance({ budget, spent, spentToday, today }),
      daysLeft: daysLeftInMonth(today),
      pace: monthPace(transactions, ym, today),
      streak: currentStreak(transactions, today, pending),
      longest: longestStreak(transactions, today, pending),
      week: done,
      spentDays,
      todayIndex: weekdayIndex(today),
      recent: [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4),
      charge: nextAutoCharge(recurring, today),
      methodName: new Map(methods.map((m) => [m.id, m.name])),
      ym,
      month: monthLabel(today),
    };
  }, [transactions, pending, budget, methods, recurring]);

  const hasBudget = budget > 0;
  const over = view.left < 0;
  const warnBudget = over && hasBudget && !alerted.includes(view.ym);
  const keeping = view.spentToday === 0;
  const overToday = view.allowance != null && view.spentToday > view.allowance;
  const todayKey = toDateKey(new Date());
  const confirmed = pending.key == null;
  const unread = useUnread();
  const lastMonth = ((new Date().getMonth() + 11) % 12) + 1;
  // 월 결산은 지난달 이야기라 달이 바뀐 첫 주에만 띄운다.
  const monthStart = new Date().getDate() <= MONTHLY_BANNER_DAYS;
  const upcoming = useMemo(() => {
    const today = new Date();

    return [...recurring].sort((a, b) => daysUntilBilling(a, today) - daysUntilBilling(b, today)).slice(0, 3);
  }, [recurring]);

  const header = (
    <SpaceHeader
      meLabel="내 가계부"
      right={
        <IconButton label={unread ? '알림, 새 알림 있음' : '알림'} onPress={() => router.push('/inbox')}>
          <IconBell size={22} color={c.ink} />
          {unread ? <View style={[styles.unread, { backgroundColor: c.negative, borderColor: c.bg }]} /> : null}
        </IconButton>
      }
    />
  );

  if (spaceGroup) {
    return (
      <View style={styles.fill}>
        {header}
        <GroupHome key={spaceGroup.id} groupId={spaceGroup.id} header={null} tab />
      </View>
    );
  }

  return (
    <View style={styles.fill}>
      {header}
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ServerBanner />
        <SetupCard />

        {monthStart ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/monthly')}
            style={[styles.monthly, { backgroundColor: c.brandSoft }]}
          >
            <Row gap="md">
              <Stack gap="xxs" style={styles.fill}>
                <Text variant="label1" weight="bold" color="inkStrong">
                  {lastMonth}월 결산이 나왔어요
                </Text>
                <Text variant="label2" color="inkSoft">
                  아낀 돈 · 무지출 일수를 한 장에 모았어요
                </Text>
              </Stack>
              <IconChevronRight size={16} color={c.inkMuted} />
            </Row>
          </Pressable>
        ) : null}

        <View style={styles.first}>
          <Stack gap="3xl">
            <Tap label={streakLabel(view.streak, view.longest, !keeping)} to="/mission">
              <Stack gap="3xl">
                <StreakTitle streak={view.streak} longest={view.longest} spentToday={!keeping} />
                <WeekDots
                  week={view.week}
                  spent={view.spentDays}
                  todayIndex={view.todayIndex}
                  pending={keeping && !confirmed}
                />
              </Stack>
            </Tap>
            <Row
              between
              gap="xl"
              style={[styles.strip, { backgroundColor: keeping ? c.brandSoft : c.fillSoft }]}
            >
              <Text variant="label1" color="inkSoft" style={styles.fill}>
                {!keeping ? '오늘은 지출이 있어요' : confirmed ? '오늘 무지출을 확인했어요' : '오늘은 아직 지출이 없어요'}
              </Text>
              <Button
                label={keeping && !confirmed ? '오늘 무지출 확인' : '미션 보기'}
                variant={keeping && !confirmed ? 'primary' : 'secondary'}
                size="small"
                onPress={() => {
                  if (keeping && !confirmed) {
                    confirmDay(todayKey);
                    router.push('/missions/celebrate');
                  } else router.push('/mission');
                }}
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
                label={overToday ? '오늘 더 쓴 돈' : '오늘 남은 돈'}
                caption={
                  view.spentToday > 0
                    ? `하루 ${wonUnit(view.allowance)} 중 ${wonUnit(view.spentToday)} 썼어요`
                    : `하루 ${wonUnit(view.allowance)}까지 쓸 수 있어요`
                }
                value={wonUnit(view.allowance - view.spentToday)}
                color={overToday ? 'negative' : 'brand'}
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
            {isQuiet(view.pace) ? (
              <Text
                variant="label2"
                color="inkMuted"
                accessibilityRole="link"
                onPress={() => router.push('/stats/trend')}
              >
                {quietSentence(view.pace.until)}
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

        {recurring.length > 0 ? (
          <>
            <Band />
            <View style={styles.block}>
              <Row between gap="xl">
                <Stack gap="xs">
                  <Text variant="headline2" weight="bold" color="inkStrong">
                    고정 지출
                  </Text>
                  <Text variant="label2" color="inkMuted">
                    매월 {wonUnit(monthlyTotal(recurring))}
                  </Text>
                </Stack>
                <TextButton label="관리" size="small" color="inkMuted" onPress={() => router.push('/recurring')} />
              </Row>
              <Stack style={styles.rows}>
                {upcoming.map((r) => {
                  const days = daysUntilBilling(r, new Date());

                  return (
                    <ListRow
                      key={r.id}
                      leading={<MerchantIcon merchant={r.name} category={findCategory(categories, r.categoryId)} />}
                      title={r.name}
                      subtitle={`매월 ${r.cycleDay}일 · ${days === 0 ? '오늘' : `${days}일 뒤`}`}
                      value={wonUnit(r.amount)}
                      onPress={() => router.push(`/recurring/${r.id}`)}
                    />
                  );
                })}
              </Stack>
            </View>
          </>
        ) : null}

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
  monthly: { borderRadius: radius.card, padding: space.xl, marginTop: space.md, marginBottom: space['3xl'] },
  // 아이콘 버튼은 자식을 아이콘 크기 상자에 담는다. 그 상자의 오른쪽 위 모서리에 붙인다.
  unread: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 8,
    height: 8,
    borderRadius: radius.pill,
    borderWidth: 1.5,
  },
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
