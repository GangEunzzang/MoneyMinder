import { router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { isCaptured, type Transaction, type TransactionSource } from '@/entities/transaction/model';
import {
  categoryMonth,
  shopHistory,
  shopName,
} from '@/entities/transaction/shopHistory';
import { useLedger } from '@/entities/transaction/store';
import { useRecurring } from '@/entities/recurring/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { confirmReview } from '@/features/capture';
import { dateFull, signedWon, won } from '@/shared/lib/format';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  Button,
  ConfirmDialog,
  DetailRow,
  EmptyState,
  IconButton,
  IconChart,
  IconChevronRight,
  IconPencil,
  IconReceipt,
  IconReceiptLine,
  IconRepeat,
  IconTrash,
  ListRow,
  NumText,
  ScreenHeader,
  SectionHeader,
  SectionMessage,
  Stack,
  Text,
} from '@/shared/ui';

const SOURCE_LABEL: Partial<Record<TransactionSource, string>> = {
  notification: '결제 알림에서 자동기록',
  paste: '붙여넣은 결제 문자에서 자동기록',
  shortcut: '단축어로 받은 결제 문자에서 자동기록',
};

/** 구역 제목 한 줄에 들어가는 이름 길이. 넘으면 이름 대신 「이 가게」로 부른다. */
const TITLE_NAME_MAX = 12;

function relatedShopTitle(name: string, income: boolean): string {
  const who = name.length > TITLE_NAME_MAX ? (income ? '여기' : '이 가게') : name;

  return income ? `${who}에서 받은 돈` : `${who}에서 쓴 돈`;
}

function RelatedRow({
  icon,
  title,
  subtitle,
  value,
  onPress,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  value?: string;
  onPress: () => void;
}) {
  const c = useColors();

  return (
    <ListRow
      leading={<View style={[styles.glyph, { backgroundColor: c.brandSoft }]}>{icon}</View>}
      title={title}
      subtitle={subtitle}
      value={value}
      trailing={<IconChevronRight size={16} color={c.inkFaint} />}
      onPress={onPress}
    />
  );
}

type InfoRow = { label: string; value: string; onPressValue?: () => void };

export default function TransactionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const transactions = useLedger((s) => s.transactions);
  const remove = useLedger((s) => s.remove);
  const categories = useCategories();
  const methods = usePaymentMethods((s) => s.methods);
  const [confirming, setConfirming] = useState(false);
  const recurrings = useRecurring((s) => s.items);

  const txn = useMemo(() => transactions.find((t) => t.id === id), [transactions, id]);
  const shop = useMemo(() => (txn ? shopHistory(transactions, txn) : null), [transactions, txn]);
  const month = useMemo(
    () => (txn && !shop ? categoryMonth(transactions, txn) : null),
    [transactions, txn, shop],
  );

  if (!txn) {
    return (
      <>
        <ScreenHeader title="거래 상세" />
        <EmptyState
          icon={<IconReceipt size={28} color={c.inkMuted} />}
          title="삭제된 거래예요"
          body="내역에서 다른 거래를 골라 주세요"
        />
      </>
    );
  }

  const cat = findCategory(categories, txn.categoryId);
  const method = methods.find((m) => m.id === txn.paymentMethodId);
  const income = txn.type === 'income';
  const signed = (t: Transaction) => signedWon(t.type === 'income' ? t.amount : -t.amount);
  const edit = () => router.push(`/add?id=${txn.id}`);
  const linked = recurrings.find((r) => r.name === txn.merchant);
  const registerFixed = () =>
    router.push({
      pathname: '/recurring/new',
      params: {
        amount: String(txn.amount),
        name: txn.merchant ?? '',
        day: txn.date.slice(8, 10),
        categoryId: txn.categoryId,
        paidMonth: txn.date.slice(0, 7),
      },
    });
  const repeatMonths = new Set(
    transactions
      .filter((t) => t.type === 'expense' && t.merchant && t.merchant === txn.merchant && t.amount === txn.amount)
      .map((t) => t.date.slice(0, 7)),
  ).size;
  const catMonth = transactions
    .filter((t) => t.type === txn.type && t.categoryId === txn.categoryId && t.date.startsWith(txn.date.slice(0, 7)))
    .reduce((sum, t) => sum + t.amount, 0);
  const canFix = !income && !txn.autoRecorded && !linked;

  const rows: InfoRow[] = [
    { label: '카테고리', value: cat.label },
    ...(method
      ? [{ label: '결제수단', value: method.name }]
      : income
        ? []
        : [{ label: '결제수단', value: '추가하기', onPressValue: edit }]),
    ...(txn.autoRecorded ? [{ label: '기록', value: '고정 지출에서 자동기록' }] : []),
    ...(isCaptured(txn) ? [{ label: '기록', value: SOURCE_LABEL[txn.source] ?? '자동기록' }] : []),
    txn.memo ? { label: '메모', value: txn.memo } : { label: '메모', value: '추가하기', onPressValue: edit },
  ];

  const history = shop ?? month;


  const onDelete = () => {
    remove(txn.id);
    setConfirming(false);
    router.back();
  };

  return (
    <>
      <ScreenHeader
        title="거래 상세"
        right={
          <>
            <IconButton label="수정" onPress={edit}>
              <IconPencil size={22} color={c.ink} />
            </IconButton>
            <IconButton label="삭제" onPress={() => setConfirming(true)}>
              <IconTrash size={22} color={c.ink} />
            </IconButton>
          </>
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack center gap="md" style={styles.head}>
          <MerchantIcon merchant={txn.merchant} category={cat} />
          <Stack gap="xxs" style={styles.headText}>
            <Text variant="body2" weight="medium" numberOfLines={1} style={styles.centered}>
              {txn.merchant || cat.label}
            </Text>
            <NumText
              variant="heading1"
              weight="bold"
              color={income ? 'positive' : 'inkStrong'}
              numberOfLines={1}
              adjustsFontSizeToFit
              style={styles.centered}
            >
              {signed(txn)}원
            </NumText>
          </Stack>
          <Text variant="label2" color="inkMuted">
            {[dateFull(txn.date), txn.occurredAt?.slice(11, 16)].filter(Boolean).join(' · ')}
          </Text>
        </Stack>

        {txn.needsReview ? (
          <Stack gap="md" style={styles.review}>
            <SectionMessage
              title="자동으로 기록했어요"
              description="금액과 카테고리를 확인해 주세요"
            />
            <Button
              label="맞아요"
              variant="secondary"
              onPress={() => confirmReview(txn.id, txn.captureKey)}
            />
          </Stack>
        ) : null}

        <Band />

        <Stack style={styles.rows}>
          {rows.map((row, index) => (
            <DetailRow key={`${row.label}${index}`} {...row} divider={index > 0} />
          ))}
        </Stack>

        <Band thin />

        <SectionHeader title="관련 기록" />
        {history ? (
          <RelatedRow
            icon={<IconReceiptLine size={20} color={c.brand} />}
            title={shop ? relatedShopTitle(shopName(txn.merchant), income) : `이번 달 ${cat.label}`}
            subtitle={
              shop
                ? [
                    `이번 달 ${shop.monthCount}번`,
                    shop.usual != null ? `평소 ${won(shop.usual)}원` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : `${month?.monthCount ?? 0}번 · ${won(month?.monthTotal ?? 0)}원`
            }
            value={`${history.total}건`}
            onPress={() => router.push(`/transaction/history?of=${txn.id}`)}
          />
        ) : null}
        {txn.type === 'expense' ? (
          <RelatedRow
            icon={<IconChart size={20} color={c.brand} />}
            title={`${cat.label} 리포트`}
            subtitle={`이번 달 ${won(catMonth)}원 · 다른 카테고리와 비교`}
            onPress={() => router.push({ pathname: '/stats', params: { ym: txn.date.slice(0, 7) } })}
          />
        ) : null}
        {canFix ? (
          <RelatedRow
            icon={<IconRepeat size={20} color={c.brand} />}
            title={repeatMonths >= 2 ? `${repeatMonths}달째 같은 금액이에요` : '매달 나가는 지출인가요?'}
            subtitle="고정 지출로 등록하면 결제일에 자동 기록"
            onPress={registerFixed}
          />
        ) : null}
      </ScrollView>

      <ConfirmDialog
        visible={confirming}
        title="거래를 삭제할까요?"
        message={`${txn.merchant || cat.label} · ${won(txn.amount)}원\n되돌릴 수 없어요`}
        confirmLabel="삭제"
        onCancel={() => setConfirming(false)}
        onConfirm={onDelete}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  head: { paddingTop: space.md, paddingBottom: space['4xl'] },
  headText: { alignSelf: 'stretch' },
  centered: { textAlign: 'center' },
  review: { paddingBottom: space['4xl'] },
  rows: { paddingVertical: space.md },
  glyph: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
