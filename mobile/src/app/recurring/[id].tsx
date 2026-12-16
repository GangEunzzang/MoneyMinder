import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { daysUntilBilling, isSettledThisMonth, nextBillingDate } from '@/entities/recurring/model';
import { useRecurring } from '@/entities/recurring/store';
import { usePaymentMethod } from '@/entities/payment-method/store';
import { isExpense } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { signedWon, withParticle, won } from '@/shared/lib/format';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  ConfirmDialog,
  ContentBadge,
  EmptyState,
  ProgressBar,
  ProgressTracker,
  Row,
  ScreenHeader,
  SectionHeader,
  SettingRow,
  Stack,
  Stat,
  StatBox,
  Text,
  TextButton,
  ToggleRow,
  type TrackerStep,
} from '@/shared/ui';

/** 상세에는 최근 몇 번만 둔다. 매달 쌓이므로 다 펼치면 화면이 끝없이 길어진다. */
const RECENT = 3;

const md = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일`;

export default function RecurringDetail() {
  const c = useColors();
  const categories = useCategories();
  const { id } = useLocalSearchParams<{ id: string }>();
  const item = useRecurring((s) => s.items.find((r) => r.id === id));
  const update = useRecurring((s) => s.update);
  const remove = useRecurring((s) => s.remove);
  const method = usePaymentMethod(item?.paymentMethodId ?? null);
  const transactions = useLedger((s) => s.transactions);
  const [confirming, setConfirming] = useState(false);

  const history = useMemo(
    () =>
      item
        ? transactions
            .filter((t) => isExpense(t) && t.merchant === item.name)
            .sort((a, b) => (a.date < b.date ? 1 : -1))
        : [],
    [transactions, item],
  );

  if (!item) {
    return (
      <>
        <ScreenHeader title="고정 지출" />
        <EmptyState
          title="삭제된 고정 지출이에요"
          body="목록에서 다른 고정 지출을 골라 주세요"
          actionLabel="돌아가기"
          onAction={() => router.back()}
        />
      </>
    );
  }

  const today = new Date();
  const cat = findCategory(categories, item.categoryId);
  const settled = isSettledThisMonth(item, today);
  const days = daysUntilBilling(item, today);
  const next = nextBillingDate(item, today);
  const nextLabel = `${next.getMonth() + 1}월 ${item.cycleDay}일`;
  const yearTotal = history.filter((t) => t.date.startsWith(String(today.getFullYear()))).reduce((s, t) => s + t.amount, 0);
  const months = new Set(history.map((t) => t.date.slice(0, 7))).size;
  const edit = () => router.push(`/recurring/new?id=${item.id}`);
  const seeAll = () => router.push(`/transaction/history?of=${history[0]?.id ?? ''}`);
  const meta = `매월 ${item.cycleDay}일 · ${cat.label}${method ? ` · ${method.name}` : ''}`;

  const settings = (
    <>
      <ToggleRow
        label="결제일에 자동으로 기록"
        hint="실제 출금과는 따로, 이 금액으로 내역에 넣어요"
        on={item.autoRecord}
        onChange={(on) => update(item.id, { autoRecord: on })}
      />
      <ToggleRow
        label="결제 3일 전 알림"
        on={item.remindBeforeDays > 0}
        onChange={(on) => update(item.id, { remindBeforeDays: on ? 3 : 0 })}
      />
      <SettingRow label="결제일" value={`매월 ${item.cycleDay}일`} onPress={edit} />
      <SettingRow label="결제수단" value={method?.name ?? '정하지 않음'} onPress={edit} />
    </>
  );

  const remover = (
    <Stack style={styles.group}>
      <SettingRow label="고정 지출 삭제" danger onPress={() => setConfirming(true)} />
    </Stack>
  );

  const steps: TrackerStep[] = [
    {
      id: 'next',
      label: `${nextLabel} · 예정`,
      state: 'active',
      trailing: <Text variant="label2" color="brand" weight="bold">{signedWon(-item.amount)}</Text>,
    },
    ...history.slice(0, RECENT).map((t) => ({
      id: t.id,
      label: `${md(t.date)} · ${t.autoRecorded ? '자동기록' : '직접 기록'}`,
      state: 'done' as const,
      trailing: <Text variant="label2" color="inkMuted">{signedWon(-t.amount)}</Text>,
      onPress: () => router.push(`/transaction/${t.id}`),
    })),
  ];
  const cycle = Math.min(1, Math.max(0, 1 - days / 30));
  const body = (
    <>
      <Stack gap="xl" style={[styles.next, { backgroundColor: c.brandSoft }]}>
        <Row between>
          <Text variant="label1" color="inkSoft">
            다음 결제
          </Text>
          <ContentBadge label={settled ? '이번 달 결제됨' : `D-${days}`} tone={settled ? 'positive' : 'brand'} />
        </Row>
        <Text variant="heading1" weight="bold" color="inkStrong">
          {`${nextLabel} · ${won(item.amount)}원`}
        </Text>
        <ProgressBar value={cycle} height={space.xs} />
        <Text variant="label2" color="inkMuted">
          {meta}
        </Text>
      </Stack>
      <StatBox>
        <Stat label="올해 낸 돈" value={`${won(yearTotal)}원`} />
        <Stat label="몇 달째" value={`${months}달`} divided />
      </StatBox>
      <SectionHeader title="결제 흐름" meta={`${history.length}건`} />
      <ProgressTracker steps={steps} />
      {history.length > RECENT ? <SettingRow label={`전체 ${history.length}건 보기`} onPress={seeAll} /> : null}
      <Band thin />
      <Stack style={styles.group}>{settings}</Stack>
      <Band thin />
      {remover}
    </>
  );

  return (
    <>
      <ScreenHeader
        title={item.name}
        right={<TextButton label="편집" size="small" onPress={edit} />}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {body}
      </ScrollView>

      <ConfirmDialog
        visible={confirming}
        title={`${withParticle(item.name, '을', '를')} 삭제할까요?`}
        message={'기록된 내역은 그대로 남아요.\n다음 달부터 자동 기록이 멈춰요'}
        confirmLabel="삭제"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          remove(item.id);
          router.back();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
  group: { paddingBottom: space.md },
  next: { marginTop: space.md, marginBottom: space['3xl'], padding: space['3xl'], borderRadius: radius.card },
});
