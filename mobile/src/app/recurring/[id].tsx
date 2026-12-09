import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { daysUntilBilling, isSettledThisMonth, nextBillingDate } from '@/entities/recurring/model';
import { useRecurring } from '@/entities/recurring/store';
import { usePaymentMethod } from '@/entities/payment-method/store';
import { filterMonth, monthKey } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { relativeDay, signedWon, withParticle, won } from '@/shared/lib/format';
import { screenPadding, space } from '@/shared/theme';
import {
  Band,
  ConfirmDialog,
  EmptyState,
  ListRow,
  ScreenHeader,
  SettingRow,
  SectionHeader,
  Stack,
  Summary,
  TextButton,
  ToggleRow,
} from '@/shared/ui';

export default function RecurringDetail() {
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
        ? filterMonth(transactions, monthKey(new Date())).filter(
            (t) => t.autoRecorded && t.merchant === item.name,
          )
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

  const onDelete = () => {
    setConfirming(false);
    remove(item.id);
    router.back();
  };

  return (
    <>
      <ScreenHeader
        title={item.name}
        right={<TextButton label="편집" size="small" onPress={() => router.push(`/recurring/new?id=${item.id}`)} />}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Summary
          label={`매월 ${item.cycleDay}일 · ${cat.label}${method ? ` · ${method.name}` : ''}`}
          value={won(item.amount)}
          caption={
            settled
              ? `이번 달은 결제됐어요 · 다음은 ${relativeDay(daysUntilBilling(item, today))}`
              : `${relativeDay(daysUntilBilling(item, today))}에 빠져나가요 (${nextBillingDate(item, today).getMonth() + 1}월 ${item.cycleDay}일)`
          }
          captionColor={settled ? 'inkMuted' : 'brand'}
        />

        <Band />

        <Stack style={styles.toggles}>
          <ToggleRow
            label="결제일에 자동으로 기록"
            hint={`${item.name} ${won(item.amount)}원이 매월 ${item.cycleDay}일 내역에 추가돼요`}
            on={item.autoRecord}
            onChange={(on) => update(item.id, { autoRecord: on })}
          />
          <ToggleRow
            label="결제 3일 전 알림"
            on={item.remindBeforeDays > 0}
            onChange={(on) => update(item.id, { remindBeforeDays: on ? 3 : 0 })}
          />
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader title="자동 기록된 내역" meta={`${history.length}건`} first />
          {history.length === 0 ? (
            <EmptyState
              inline
              title="이번 달 자동 기록이 없어요"
              body={'결제일에 이 고정 지출이\n내역에 자동으로 쌓여요'}
            />
          ) : (
            history.map((t) => (
              <ListRow
                key={t.id}
                leading={<MerchantIcon merchant={t.merchant} category={cat} />}
                title={t.merchant}
                subtitle={`${t.date.slice(5).replace('-', '월 ')}일 · 자동기록`}
                value={signedWon(-t.amount)}
              />
            ))
          )}
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SettingRow label="고정 지출 삭제" danger onPress={() => setConfirming(true)} />
        </Stack>
      </ScrollView>


      <ConfirmDialog
        visible={confirming}
        title={`${withParticle(item.name, '을', '를')} 삭제할까요?`}
        message={'기록된 내역은 그대로 남아요.\n다음 달부터 자동 기록이 멈춰요'}
        confirmLabel="삭제"
        onCancel={() => setConfirming(false)}
        onConfirm={onDelete}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
  toggles: { paddingVertical: space.md },
  group: { paddingBottom: space.md },
});
