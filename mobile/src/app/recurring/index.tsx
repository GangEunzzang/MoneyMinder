import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import {
  daysUntilBilling,
  isSettledThisMonth,
  monthlyTotal,
  type Recurring,
  remainingThisMonth,
  sortByUpcoming,
} from '@/entities/recurring/model';
import { useRecurring } from '@/entities/recurring/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { relativeDay, won, wonUnit } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  Band,
  Button,
  CategoryIcon,
  EmptyState,
  IconChevronRight,
  IconRepeat,
  ListRow,
  NumText,
  ScreenHeader,
  SectionHeader,
  Stack,
  Summary,
  Text,
  ToggleRow,
} from '@/shared/ui';

export default function RecurringScreen() {
  const c = useColors();
  const items = useRecurring((s) => s.items);
  const categories = useCategories();
  const update = useRecurring((s) => s.update);
  const methods = usePaymentMethods((s) => s.methods);

  const view = useMemo(() => {
    const today = new Date();
    const sorted = sortByUpcoming(items, today);
    const upcoming = sorted.filter((r) => !isSettledThisMonth(r, today));
    const settled = sorted.filter((r) => isSettledThisMonth(r, today));

    return {
      today,
      upcoming,
      settled,
      total: monthlyTotal(items),
      remaining: remainingThisMonth(items, today),
      next: upcoming[0],
      methodName: new Map(methods.map((m) => [m.id, m.name])),
    };
  }, [items, methods]);

  const allAuto = items.length > 0 && items.every((r) => r.autoRecord);
  const allRemind = items.length > 0 && items.every((r) => r.remindBeforeDays > 0);

  const setAllAuto = (on: boolean) => items.forEach((r) => update(r.id, { autoRecord: on }));
  const setAllRemind = (on: boolean) =>
    items.forEach((r) => update(r.id, { remindBeforeDays: on ? 3 : 0 }));

  const renderRow = (r: Recurring, settled: boolean) => {
    const cat = findCategory(categories, r.categoryId);
    const method = r.paymentMethodId ? view.methodName.get(r.paymentMethodId) : null;
    const when = settled
      ? `${r.cycleDay}일 결제됨`
      : `${relativeDay(daysUntilBilling(r, view.today))} · 매월 ${r.cycleDay}일`;

    return (
      <ListRow
        key={r.id}
        leading={
          <CategoryIcon icon={cat.icon} tint={cat.tint} tintSoft={cat.tintSoft} dimmed={settled} />
        }
        title={r.name}
        subtitle={method ? `${when} · ${method}` : when}
        value={wonUnit(r.amount)}
        dimmed={settled}
        trailing={<IconChevronRight size={16} color={c.inkFaint} />}
        onPress={() => router.push(`/recurring/${r.id}`)}
      />
    );
  };

  if (items.length === 0) {
    return (
      <>
        <ScreenHeader title="고정 지출" />
        <EmptyState
          icon={<IconRepeat size={28} color={c.inkMuted} />}
          title="등록한 고정 지출이 없어요"
          body={'매월 나가는 돈은 결제일에 자동으로 기록돼요\n넷플릭스 · 통신비처럼요'}
          actionLabel="고정 지출 추가"
          onAction={() => router.push('/recurring/new')}
        />
      </>
    );
  }

  return (
    <>
      <ScreenHeader title="고정 지출" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Summary
          label="매월 고정 지출"
          value={won(view.total)}
          caption={
            view.next
              ? `${view.next.name}가 ${relativeDay(daysUntilBilling(view.next, view.today))}에 빠져나가요`
              : undefined
          }
          trailing={
            <Stack style={styles.right}>
              <Text variant="caption1" color="inkMuted">
                이번 달 남은
              </Text>
              <NumText variant="label1" weight="bold" color="accentViolet">
                {won(view.remaining)}원
              </NumText>
            </Stack>
          }
        />

        {view.upcoming.length > 0 ? (
          <>
            <Band />
            <Stack style={styles.group}>
              <SectionHeader
                title="곧 결제"
                meta={`${view.upcoming.length}건 · ${wonUnit(view.remaining)}`}
                accent
                first
              />
              {view.upcoming.map((r) => renderRow(r, false))}
            </Stack>
          </>
        ) : null}

        {view.settled.length > 0 ? (
          <>
            <Band thin />
            <Stack style={styles.group}>
              <SectionHeader
                title="이번 달 완료"
                meta={`${view.settled.length}건 · ${wonUnit(view.total - view.remaining)}`}
                first
              />
              {view.settled.map((r) => renderRow(r, true))}
            </Stack>
          </>
        ) : null}

        <Band />
        <Stack style={styles.toggles}>
          <ToggleRow
            label="결제일에 자동으로 기록"
            hint="결제일에 내역에 자동으로 쌓여요"
            on={allAuto}
            onChange={setAllAuto}
          />
          <ToggleRow
            label="결제 3일 전 알림"
            hint="결제 전에 잔액 확인을 알려드려요"
            on={allRemind}
            onChange={setAllRemind}
          />
        </Stack>
      </ScrollView>

      <ActionArea>
        <Button
          label="고정 지출 추가"
          variant="secondary"
          onPress={() => router.push('/recurring/new')}
        />
      </ActionArea>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
  right: { alignItems: 'flex-end' },
  group: { paddingBottom: space.md },
  toggles: { paddingVertical: space.md },
});
