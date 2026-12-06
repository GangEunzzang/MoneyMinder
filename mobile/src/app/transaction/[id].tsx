import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { isCaptured, type TransactionSource } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { confirmReview } from '@/features/capture';
import { dateFull, signedWon } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  Band,
  Button,
  ConfirmDialog,
  DetailRow,
  EmptyState,
  IconReceipt,
  Note,
  ScreenHeader,
  Stack,
  Summary,
} from '@/shared/ui';

const SOURCE_LABEL: Partial<Record<TransactionSource, string>> = {
  notification: '결제 알림에서 자동기록',
  paste: '붙여넣은 결제 문자에서 자동기록',
  shortcut: '단축어로 받은 결제 문자에서 자동기록',
};

export default function TransactionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const txn = useLedger((s) => s.transactions.find((t) => t.id === id));
  const remove = useLedger((s) => s.remove);
  const categories = useCategories();
  const methods = usePaymentMethods((s) => s.methods);
  const [confirming, setConfirming] = useState(false);

  if (!txn) {
    return (
      <>
        <ScreenHeader title="거래 상세" />
        <EmptyState
          icon={<IconReceipt size={28} color={c.inkMuted} />}
          title="삭제된 거래예요"
          body="내역에서 다른 거래를 골라주세요"
        />
      </>
    );
  }

  const cat = findCategory(categories, txn.categoryId);
  const method = methods.find((m) => m.id === txn.paymentMethodId);
  const income = txn.type === 'income';
  const heroName = txn.merchant || cat.label;

  const rows: [string, string][] = [
    ['카테고리', cat.label],
    ['날짜', dateFull(txn.date)],
    ...(method ? [['결제수단', method.name] as [string, string]] : []),
    ...(txn.occurredAt ? [['결제 시각', txn.occurredAt.slice(11, 16)] as [string, string]] : []),
    ...(txn.autoRecorded ? [['기록', '고정 지출에서 자동기록'] as [string, string]] : []),
    ...(isCaptured(txn) ? [['기록', SOURCE_LABEL[txn.source] ?? '자동기록'] as [string, string]] : []),
    ...(txn.memo ? [['메모', txn.memo] as [string, string]] : []),
  ];

  const onDelete = () => {
    remove(txn.id);
    setConfirming(false);
    router.back();
  };

  return (
    <>
      <ScreenHeader title="거래 상세" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Summary
          label={heroName}
          value={signedWon(income ? txn.amount : -txn.amount)}
          color={income ? 'positive' : 'ink'}
          trailing={<MerchantIcon merchant={txn.merchant} category={cat} />}
        />

        <Band />

        <Stack style={styles.rows}>
          {rows.map(([key, value], index) => (
            <DetailRow key={key} label={key} value={value} divider={index > 0} />
          ))}
        </Stack>

        {txn.needsReview ? (
          <Stack gap="md" style={styles.review}>
            <Note>자동으로 넣은 기록이에요. 금액과 카테고리가 맞는지 봐주세요.</Note>
            <Button
              label="맞아요"
              variant="secondary"
              onPress={() => confirmReview(txn.id, txn.captureKey)}
            />
          </Stack>
        ) : null}
      </ScrollView>

      <ActionArea row>
        <Button
          label="수정"
          variant="secondary"
          style={styles.action}
          onPress={() => router.push(`/add?id=${txn.id}`)}
        />
        <Button
          label="삭제"
          variant="danger"
          style={styles.action}
          onPress={() => setConfirming(true)}
        />
      </ActionArea>

      <ConfirmDialog
        visible={confirming}
        title="이 거래를 삭제할까요?"
        message="삭제하면 되돌릴 수 없어요"
        confirmLabel="삭제"
        onCancel={() => setConfirming(false)}
        onConfirm={onDelete}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: screenPadding, paddingBottom: space['4xl'] },
  rows: { paddingTop: space.md },
  review: { paddingTop: space['4xl'] },
  action: { flex: 1 },
});
