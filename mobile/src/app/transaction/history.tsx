import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { paidFor } from '@/entities/recurring/model';
import { useRecurring } from '@/entities/recurring/store';
import { type Transaction, txnMeta, txnTitle } from '@/entities/transaction/model';
import { categoryMonth, shopHistory, shopName } from '@/entities/transaction/shopHistory';
import { useLedger } from '@/entities/transaction/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { useLatestId } from '@/entities/unsent/store';
import { dateHeading, signedWon, won } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import { EmptyState, IconReceipt, ListRow, ScreenHeader, SectionHeader } from '@/shared/ui';

/** 고정 지출이 낸 돈 전부, 또는 거래 상세의 가게 구역이 센 기록 전부. 같은 계산을 쓰니 건수가 구역과 어긋나지 않는다. */
export default function ShopEntries() {
  const { recurring: recurringId, ...params } = useLocalSearchParams<{ of?: string; recurring?: string }>();
  const of = useLatestId('transaction', params.of);
  const c = useColors();
  const transactions = useLedger((s) => s.transactions);
  const categories = useCategories();
  const methods = usePaymentMethods((s) => s.methods);

  const recurring = useRecurring((s) => s.items.find((r) => r.id === recurringId));

  const view = useMemo(() => {
    if (recurring) {
      const rows = transactions.filter((t) => paidFor(recurring, t)).sort((a, b) => b.date.localeCompare(a.date));

      return { title: recurring.name, rows, total: rows.reduce((sum, t) => sum + t.amount, 0), income: false };
    }

    const txn = transactions.find((t) => t.id === of);
    if (!txn) return null;

    const shop = shopHistory(transactions, txn);
    const rows = (shop ?? categoryMonth(transactions, txn)).all;

    return {
      title: shop ? shopName(txn.merchant) : `이번 달 ${findCategory(categories, txn.categoryId).label}`,
      rows,
      total: rows.reduce((sum, t) => sum + t.amount, 0),
      income: txn.type === 'income',
    };
  }, [transactions, categories, of, recurring]);

  const methodName = useMemo(() => new Map(methods.map((m) => [m.id, m.name])), [methods]);

  if (!view) {
    return (
      <>
        <ScreenHeader title="기록" />
        <EmptyState
          icon={<IconReceipt size={28} color={c.inkMuted} />}
          title="삭제된 거래예요"
          body="내역에서 다른 거래를 골라 주세요"
        />
      </>
    );
  }

  const renderRow = ({ item: t }: { item: Transaction }) => {
    const cat = findCategory(categories, t.categoryId);
    const method = t.paymentMethodId ? methodName.get(t.paymentMethodId) : null;

    return (
      <ListRow
        leading={<MerchantIcon merchant={t.merchant} category={cat} />}
        title={txnTitle(t, cat.label)}
        subtitle={[dateHeading(t.date), txnMeta(t, cat.label, method)].filter(Boolean).join(' · ')}
        value={signedWon(t.type === 'expense' ? -t.amount : t.amount)}
        valueColor={t.type === 'income' ? 'positive' : 'ink'}
        onPress={() => router.push(`/transaction/${t.id}`)}
      />
    );
  };

  return (
    <>
      <ScreenHeader title={view.title} />
      <FlatList
        data={view.rows}
        keyExtractor={(t) => t.id}
        renderItem={renderRow}
        ListHeaderComponent={
          <SectionHeader
            size="xsmall"
            first
            title={`${view.rows.length}건`}
            meta={`총 ${view.income ? '+' : ''}${won(view.total)}원`}
          />
        }
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
});
