import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { isCaptured, type Transaction, type TransactionSource } from '@/entities/transaction/model';
import {
  categoryMonth,
  HISTORY_ROWS,
  shopHistory,
  shopName,
  sinceLastLabel,
} from '@/entities/transaction/shopHistory';
import { useLedger } from '@/entities/transaction/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { confirmReview } from '@/features/capture';
import { dateFull, dateHeading, signedWon, won } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  BottomSheet,
  Button,
  ConfirmDialog,
  DetailRow,
  EmptyState,
  IconButton,
  IconMore,
  IconPencil,
  IconReceipt,
  NumText,
  PressOverlay,
  Row,
  ScreenHeader,
  SectionHeader,
  SectionMessage,
  SettingRow,
  Stack,
  Stat,
  StatBox,
  Text,
} from '@/shared/ui';

const SOURCE_LABEL: Partial<Record<TransactionSource, string>> = {
  notification: '결제 알림에서 자동기록',
  paste: '붙여넣은 결제 문자에서 자동기록',
  shortcut: '단축어로 받은 결제 문자에서 자동기록',
};

/** 천만원대는 세 칸 폭에 본문 크기로 안 들어간다. 내역 요약과 같은 규칙으로 줄인다. */
const TIGHT_FROM = 10_000_000;

/** 구역 제목 한 줄에 들어가는 이름 길이. 넘으면 이름 대신 「이 가게」로 부른다. */
const TITLE_NAME_MAX = 12;

function historyTitle(name: string, income: boolean): string {
  const who = name.length > TITLE_NAME_MAX ? (income ? '여기' : '이 가게') : name;

  return income ? `${who}에서 받은 돈` : `${who}에서`;
}

type InfoRow = { label: string; value: string; onPressValue?: () => void };

export default function TransactionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const transactions = useLedger((s) => s.transactions);
  const remove = useLedger((s) => s.remove);
  const categories = useCategories();
  const methods = usePaymentMethods((s) => s.methods);
  const [menu, setMenu] = useState(false);
  const [confirming, setConfirming] = useState(false);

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
          body="내역에서 다른 거래를 골라주세요"
        />
      </>
    );
  }

  const cat = findCategory(categories, txn.categoryId);
  const method = methods.find((m) => m.id === txn.paymentMethodId);
  const income = txn.type === 'income';
  const signed = (t: Transaction) => signedWon(t.type === 'income' ? t.amount : -t.amount);
  const edit = () => router.push(`/add?id=${txn.id}`);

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
  const listed = history && history.total > 1 ? history.rows : [];
  const searchWord = shop ? shopName(txn.merchant) : cat.label;

  const tight = Math.max(shop?.monthTotal ?? 0, shop?.usual ?? 0) >= TIGHT_FROM;
  const cell = (n: number) => (tight ? won(n) : `${won(n)}원`);

  const onDelete = () => {
    remove(txn.id);
    setConfirming(false);
    setMenu(false);
    router.back();
  };

  return (
    <>
      <ScreenHeader
        title="거래 상세"
        right={
          <>
            <IconButton label="수정" onPress={edit}>
              <IconPencil size={24} color={c.ink} />
            </IconButton>
            <IconButton label="더 보기" onPress={() => setMenu(true)}>
              <IconMore size={24} color={c.ink} />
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
              title="자동으로 넣은 기록이에요"
              description="금액과 카테고리가 맞는지 봐주세요"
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

        <Band />

        <SectionHeader
          title={shop ? historyTitle(shopName(txn.merchant), income) : `이번 달 ${cat.label}`}
          meta={history && history.total > HISTORY_ROWS ? '전체 보기' : undefined}
          accent
          onPressMeta={() => router.push({ pathname: '/history/search', params: { q: searchWord } })}
        />
        {shop ? (
          <StatBox>
            <Stat label={`이번 달 ${shop.monthCount}번`} value={cell(shop.monthTotal)} tight={tight} />
            {shop.usual != null ? (
              <Stat label="평소 한 번에" value={cell(shop.usual)} tight={tight} divided />
            ) : null}
            <Stat label={income ? '지난번' : '지난 방문'} value={sinceLastLabel(shop.daysSinceLast)} tight={tight} divided />
          </StatBox>
        ) : month ? (
          <StatBox>
            <Stat label={`이번 달 ${month.monthCount}번`} value={`${won(month.monthTotal)}원`} />
            <Stat label={income ? '이날 받은 돈' : '이날 쓴 돈'} value={`${won(month.dayTotal)}원`} divided />
          </StatBox>
        ) : null}

        {listed.length > 0 ? (
          <View style={styles.visits}>
            {listed.map((t) => {
              const current = t.id === txn.id;
              const where = shop ? null : t.merchant || null;

              return (
                <Pressable
                  key={t.id}
                  accessibilityRole={current ? undefined : 'button'}
                  disabled={current}
                  onPress={() => router.replace(`/transaction/${t.id}`)}
                  style={[styles.visit, current && { backgroundColor: c.brandSoft }]}
                >
                  {({ pressed }) => (
                    <>
                      <PressOverlay pressed={pressed} strength="light" />
                      <Row between gap="xl" py="xl">
                        <Text
                          variant="body2"
                          weight={current ? 'bold' : 'regular'}
                          color={current ? 'brand' : 'inkSoft'}
                          numberOfLines={1}
                          style={styles.visitLabel}
                        >
                          {[dateHeading(t.date), current ? '이번 거래' : where].filter(Boolean).join(' · ')}
                        </Text>
                        <NumText variant="body2" weight="bold" color={income ? 'positive' : 'ink'}>
                          {signed(t)}
                        </NumText>
                      </Row>
                    </>
                  )}
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </ScrollView>

      <BottomSheet visible={menu} onClose={() => setMenu(false)}>
        <SettingRow
          label="수정"
          trailing={<View />}
          onPress={() => {
            setMenu(false);
            edit();
          }}
        />
        <SettingRow label="삭제" danger trailing={<View />} onPress={() => setConfirming(true)} />
        {/* 시트가 닫히는 도중에 다른 모달을 띄우면 iOS 가 무시한다. 시트 안에서 겹쳐 띄운다. */}
        <ConfirmDialog
          visible={confirming}
          title="이 거래를 삭제할까요?"
          message="삭제하면 되돌릴 수 없어요"
          confirmLabel="삭제"
          onCancel={() => {
            setConfirming(false);
            setMenu(false);
          }}
          onConfirm={onDelete}
        />
      </BottomSheet>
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
  visits: { paddingTop: space.md },
  visit: { marginHorizontal: -screenPadding, paddingHorizontal: screenPadding },
  visitLabel: { flex: 1 },
});
