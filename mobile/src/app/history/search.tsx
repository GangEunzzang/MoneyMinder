import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { sumExpense, type Transaction } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { dateFull, monthShort, signedWon, won } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  EmptyState,
  IconSearch,
  ListRow,
  Row,
  SectionHeader,
  TextButton,
  TextField,
} from '@/shared/ui';

/** 결제처·메모·카테고리 이름을 한꺼번에 훑는다. 어디에 적었는지 기억나지 않아도 찾아진다. */
function matches(t: Transaction, categoryLabel: string, q: string): boolean {
  const hay = `${t.merchant} ${t.memo} ${categoryLabel}`.toLowerCase();

  return hay.includes(q);
}

export default function HistorySearch() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const categories = useCategories();
  const methods = usePaymentMethods((s) => s.methods);
  const transactions = useLedger((s) => s.transactions);
  const { q, ym } = useLocalSearchParams<{ q?: string; ym?: string }>();
  const [query, setQuery] = useState(q ?? '');
  // 리포트에서 가게를 눌러 오면 그 달만 본다. 리포트의 「N건」과 결과 수가 맞아야 한다.
  const [month, setMonth] = useState(ym && /^\d{4}-\d{2}$/.test(ym) ? ym : null);

  const trimmed = query.trim().toLowerCase();

  const results = useMemo(() => {
    if (trimmed.length === 0) return [];

    // 내역과 같은 순서 — 최근 기록이 위.
    return transactions
      .filter(
        (t) =>
          (month == null || t.date.startsWith(month)) &&
          matches(t, findCategory(categories, t.categoryId).label, trimmed),
      )
      .sort((a, b) => b.date.localeCompare(a.date) || (b.occurredAt ?? '').localeCompare(a.occurredAt ?? ''));
  }, [transactions, categories, trimmed, month]);

  const methodName = useMemo(() => new Map(methods.map((m) => [m.id, m.name])), [methods]);

  return (
    <View style={styles.screen}>
      <Row gap="xl" style={[styles.bar, { paddingTop: insets.top + space.md }]}>
        <View style={styles.field}>
          <TextField
            leading={<IconSearch size={20} color={c.inkMuted} />}
            value={query}
            onChangeText={setQuery}
            placeholder="결제처 · 메모 · 카테고리"
            accessibilityLabel="검색어"
            returnKeyType="search"
            autoFocus={!q}
          />
        </View>
        <TextButton label="취소" color="inkMuted" onPress={() => router.back()} />
      </Row>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {trimmed.length === 0 ? (
          <EmptyState
            inline
            icon={<IconSearch size={28} color={c.inkMuted} />}
            title="무엇을 찾고 계신가요?"
            body={'가게 이름이나 메모 일부로\n찾아드려요'}
          />
        ) : results.length === 0 && month == null ? (
          <EmptyState
            inline
            icon={<IconSearch size={28} color={c.inkMuted} />}
            title="검색 결과가 없어요"
            body="다른 검색어로 찾아 보세요"
          />
        ) : (
          <>
            <SectionHeader
              size="xsmall"
              first
              title={`${month ? `${monthShort(month)} ` : ''}검색 결과 ${results.length}건`}
              meta={`총 ${won(sumExpense(results))}원`}
            />
            {month ? (
              <Row style={styles.scope}>
                <TextButton label="전체 기간에서 찾기" size="small" onPress={() => setMonth(null)} />
              </Row>
            ) : null}
            {results.map((t) => {
              const cat = findCategory(categories, t.categoryId);
              const method = t.paymentMethodId ? methodName.get(t.paymentMethodId) : null;

              return (
                <ListRow
                  key={t.id}
                  leading={<MerchantIcon merchant={t.merchant} category={cat} />}
                  title={t.merchant || cat.label}
                  subtitle={[cat.label, dateFull(t.date).replace(/ \S+요일$/, ''), method]
                    .filter(Boolean)
                    .join(' · ')}
                  value={signedWon(t.type === 'expense' ? -t.amount : t.amount)}
                  valueColor={t.type === 'income' ? 'positive' : 'ink'}
                  onPress={() => router.push(`/transaction/${t.id}`)}
                />
              );
            })}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  bar: { paddingHorizontal: screenPadding, paddingBottom: space.xl },
  field: { flex: 1, minWidth: 0 },
  scope: { paddingBottom: space.md },
  content: { flexGrow: 1, paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
});
