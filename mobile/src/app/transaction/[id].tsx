import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { isCaptured, type TransactionSource } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { confirmReview } from '@/features/capture';
import { dateFull, signedWon, won } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  Band,
  Button,
  CategoryIcon,
  ConfirmDialog,
  DetailRow,
  EmptyState,
  IconReceipt,
  ListRow,
  Note,
  ScreenHeader,
  SectionHeader,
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
  const all = useLedger((s) => s.transactions);
  const txn = all.find((t) => t.id === id);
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

  const monthKey = txn.date.slice(0, 7);
  const sameCategory = all.filter(
    (t) => t.type === txn.type && t.categoryId === txn.categoryId && t.date.startsWith(monthKey),
  );
  const categoryTotal = sameCategory.reduce((sum, t) => sum + t.amount, 0);
  const sameMerchant = txn.merchant
    ? all
        .filter((t) => t.id !== txn.id && t.merchant === txn.merchant)
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 3)
    : [];
  const month = `${Number(monthKey.slice(5))}월`;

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
          trailing={<CategoryIcon icon={cat.icon} tint={cat.tint} tintSoft={cat.tintSoft} />}
        />

        <Band />

        <Stack style={styles.rows}>
          {rows.map(([key, value], index) => (
            <DetailRow key={key} label={key} value={value} divider={index > 0} />
          ))}
        </Stack>

        <Band />

        <Stack style={styles.rows}>
          <SectionHeader size="xsmall" title={`${month} ${cat.label}`} first />
          <DetailRow label={income ? '수입 합계' : '지출 합계'} value={won(categoryTotal)} />
          <DetailRow label="기록" value={`${sameCategory.length}건`} divider />
          <DetailRow
            label="이 기록의 비중"
            value={`${categoryTotal > 0 ? Math.round((txn.amount / categoryTotal) * 100) : 0}%`}
            divider
          />
        </Stack>

        {sameMerchant.length > 0 ? (
          <>
            <Band />
            <Stack style={styles.rows}>
              <SectionHeader size="xsmall" title={`${txn.merchant} 다른 기록`} first />
              {sameMerchant.map((t) => (
                <ListRow
                  key={t.id}
                  title={dateFull(t.date)}
                  value={signedWon(t.type === 'expense' ? -t.amount : t.amount)}
                  valueColor={t.type === 'income' ? 'positive' : 'ink'}
                  onPress={() => router.push(`/transaction/${t.id}`)}
                />
              ))}
            </Stack>
          </>
        ) : null}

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
