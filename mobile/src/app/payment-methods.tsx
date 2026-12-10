import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import {
  cardSpend,
  describe,
  isCard,
  stackSegments,
  type PaymentMethod,
} from '@/entities/payment-method/model';
import { CardThumb } from '@/entities/payment-method/CardFace';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { filterMonth, monthKey, sumByPaymentMethod, sumExpense } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { StackBar } from '@/features/payment-method';
import { percent, won, wonUnit } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  Band,
  Button,
  EmptyState,
  IconCard,
  IconChevronRight,
  ListRow,
  ScreenHeader,
  SectionHeader,
  Stack,
  Summary,
} from '@/shared/ui';

export default function PaymentMethodsScreen() {
  const c = useColors();
  const methods = usePaymentMethods((s) => s.methods);
  const transactions = useLedger((s) => s.transactions);

  const view = useMemo(() => {
    const thisMonth = filterMonth(transactions, monthKey(new Date()));
    const spendById = sumByPaymentMethod(thisMonth);

    return {
      spendById,
      cards: methods.filter(isCard),
      others: methods.filter((m) => !isCard(m)),
      cardTotal: cardSpend(methods, spendById),
      totalSpend: sumExpense(thisMonth),
      segments: stackSegments(methods, spendById),
      labels: new Map(methods.map((m) => [m.id, m.name])),
    };
  }, [methods, transactions]);

  const renderRow = (pm: PaymentMethod) => (
    <ListRow
      key={pm.id}
      leading={<CardThumb kind={pm.kind} color={pm.color} />}
      title={pm.name}
      subtitle={[describe(pm), pm.captureAlias ? '자동기록 연결' : null].filter(Boolean).join(' · ')}
      value={wonUnit(view.spendById.get(pm.id) ?? 0)}
      trailing={<IconChevronRight size={16} color={c.inkFaint} />}
      onPress={() => router.push(`/payment-method/${pm.id}`)}
    />
  );

  if (methods.length === 0) {
    return (
      <>
        <ScreenHeader title="결제수단" />
        <EmptyState
          icon={<IconCard size={28} color={c.inkMuted} />}
          title="등록한 결제수단이 없어요"
          body={'기록할 때 카드 · 현금 · 계좌를 고를 수 있어요\n이번 달 카드값도 한눈에 보여요'}
          actionLabel="결제수단 추가"
          onAction={() => router.push('/payment-method/new')}
        />
      </>
    );
  }

  return (
    <>
      <ScreenHeader title="결제수단" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Summary
          label="이번 달 카드 사용액"
          value={won(view.cardTotal)}
          caption={`전체 지출 ${won(view.totalSpend)}원의 ${percent(view.cardTotal, view.totalSpend)}%`}
        >
          <StackBar segments={view.segments} labels={view.labels} />
        </Summary>

        {view.cards.length > 0 ? (
          <>
            <Band />
            <Stack style={styles.group}>
              <SectionHeader
                title="카드"
                meta={`${view.cards.length}장 · ${wonUnit(view.cardTotal)}`}
                first
              />
              {view.cards.map(renderRow)}
            </Stack>
          </>
        ) : null}

        {view.others.length > 0 ? (
          <>
            <Band thin />
            <Stack style={styles.group}>
              <SectionHeader
                title="현금 · 계좌"
                meta={`${view.others.length}개 · ${wonUnit(
                  view.others.reduce((s, m) => s + (view.spendById.get(m.id) ?? 0), 0),
                )}`}
                first
              />
              {view.others.map(renderRow)}
            </Stack>
          </>
        ) : null}
      </ScrollView>

      <ActionArea>
        <Button
          label="결제수단 추가"
          variant="secondary"
          onPress={() => router.push('/payment-method/new')}
        />
      </ActionArea>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
  group: { paddingBottom: space.md },
});
