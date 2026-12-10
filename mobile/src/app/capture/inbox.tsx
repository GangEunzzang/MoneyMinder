import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  PENDING_REASON_LABEL,
  type PendingCapture,
  REVIEW_REASON_LABEL,
} from '@/entities/capture/model';
import { useCapture } from '@/entities/capture/store';
import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import type { Transaction } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { acceptPending, confirmReview, dismissPending, linkCard } from '@/features/capture';
import { signedWon, wonUnit } from '@/shared/lib/format';
import { screenPadding, space } from '@/shared/theme';
import {
  Band,
  BottomSheet,
  Button,
  Chip,
  EmptyState,
  FormField,
  ListRow,
  Note,
  Row,
  ScreenHeader,
  SectionHeader,
  SettingRow,
  SheetOption,
  Stack,
  TextButton,
  TextField,
} from '@/shared/ui';

function when(occurredAt: string | null, date: string): string {
  const at = occurredAt ?? `${date}T`;
  const day = `${Number(at.slice(5, 7))}월 ${Number(at.slice(8, 10))}일`;

  return occurredAt ? `${day} ${occurredAt.slice(11, 16)}` : day;
}

function pendingAmount(item: PendingCapture): string {
  if (item.amount != null) return wonUnit(item.amount);

  return item.foreign ? `${item.foreign.currency} ${item.foreign.amount}` : '';
}

export default function CaptureInbox() {
  const transactions = useLedger((s) => s.transactions);
  const update = useLedger((s) => s.update);
  const remove = useLedger((s) => s.remove);
  const pending = useCapture((s) => s.pending);
  const reasons = useCapture((s) => s.reviewReasons);
  const unlinked = useCapture((s) => s.unlinked);
  const forgetUnlinked = useCapture((s) => s.forgetUnlinked);
  const methods = usePaymentMethods((s) => s.methods);
  const categories = useCategories();

  const [reviewing, setReviewing] = useState<Transaction | null>(null);
  const [holding, setHolding] = useState<PendingCapture | null>(null);
  const [linking, setLinking] = useState<string | null>(null);
  const [krw, setKrw] = useState('');

  const review = transactions.filter((t) => t.needsReview);
  const cards = Object.entries(unlinked);
  const linkable = methods.filter((m) => m.kind !== 'cash');
  const expenseCategories = categories.filter((c) => !c.income);
  const empty = review.length === 0 && pending.length === 0 && cards.length === 0;
  const krwAmount = Number(krw.replace(/[^\d]/g, ''));

  const closeHolding = () => {
    setHolding(null);
    setKrw('');
  };

  return (
    <>
      <ScreenHeader title="확인함" />
      {empty ? (
        <EmptyState
          title="확인할 것이 없어요"
          body={'자동으로 넣은 기록 중 애매한 것이\n여기에 모여요'}
          actionLabel="결제 문자 붙여넣기"
          onAction={() => router.push('/capture/paste')}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {review.length > 0 ? (
            <Stack style={styles.group}>
              <SectionHeader title="넣어 둔 기록" meta={`${review.length}건`} first />
              {review.map((t, index) => {
                const cat = findCategory(categories, t.categoryId);
                const reason = t.captureKey ? reasons[t.captureKey] : undefined;

                return (
                  <ListRow
                    key={t.id}
                    leading={<MerchantIcon merchant={t.merchant} category={cat} />}
                    title={t.merchant || cat.label}
                    subtitle={`${when(t.occurredAt, t.date)} · ${cat.label}`}
                    below={<Note>{reason ? REVIEW_REASON_LABEL[reason] : '맞는지 확인해 주세요'}</Note>}
                    value={signedWon(-t.amount)}
                    divider={index > 0}
                    onPress={() => setReviewing(t)}
                  />
                );
              })}
            </Stack>
          ) : null}

          {pending.length > 0 ? (
            <>
              {review.length > 0 ? <Band thin /> : null}
              <Stack style={styles.group}>
                <SectionHeader title="아직 넣지 않은 것" meta={`${pending.length}건`} first />
                {pending.map((item, index) => (
                  <ListRow
                    key={item.captureKey}
                    title={item.merchant || '가맹점 없음'}
                    subtitle={`${when(item.occurredAt, '')} · ${item.cardLabel}`}
                    below={<Note>{PENDING_REASON_LABEL[item.reason]}</Note>}
                    value={pendingAmount(item)}
                    divider={index > 0}
                    onPress={() => setHolding(item)}
                  />
                ))}
              </Stack>
            </>
          ) : null}

          {cards.length > 0 ? (
            <>
              {review.length + pending.length > 0 ? <Band thin /> : null}
              <Stack style={styles.group}>
                <SectionHeader title="결제수단에 연결할 카드" meta={`${cards.length}개`} first />
                {cards.map(([label, keys], index) => (
                  <SettingRow
                    key={label}
                    label={label}
                    value={`${keys.length}건 · 연결하기`}
                    divider={index > 0}
                    onPress={() => setLinking(label)}
                  />
                ))}
                <Note>다음부터 이 카드의 결제를 그 결제수단으로 기록해요.</Note>
              </Stack>
            </>
          ) : null}
        </ScrollView>
      )}

      <BottomSheet
        visible={reviewing != null}
        title={reviewing ? `${reviewing.merchant || '기록'} ${wonUnit(reviewing.amount)}` : undefined}
        onClose={() => setReviewing(null)}
      >
        {reviewing ? (
          <Stack gap="4xl">
            <FormField label="카테고리">
              <Row gap="md" style={styles.wrap}>
                {expenseCategories.map((category) => (
                  <Chip
                    key={category.id}
                    label={category.label}
                    selected={category.id === reviewing.categoryId}
                    onPress={() => {
                      update(reviewing.id, { categoryId: category.id });
                      setReviewing({ ...reviewing, categoryId: category.id });
                    }}
                  />
                ))}
              </Row>
            </FormField>
            <Row gap="md">
              <Button
                label="삭제"
                variant="danger"
                style={styles.action}
                onPress={() => {
                  remove(reviewing.id);
                  setReviewing(null);
                }}
              />
              <Button
                label="맞아요"
                style={styles.action}
                onPress={() => {
                  confirmReview(reviewing.id, reviewing.captureKey);
                  setReviewing(null);
                }}
              />
            </Row>
          </Stack>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visible={holding != null}
        title={holding ? `${holding.merchant || '가맹점 없음'} ${pendingAmount(holding)}` : undefined}
        onClose={closeHolding}
      >
        {holding ? (
          <Stack gap="4xl">
            <Note>{PENDING_REASON_LABEL[holding.reason]}</Note>
            {holding.reason === 'foreign' ? (
              <FormField label="원화로 얼마였나요">
                <TextField
                  value={krw}
                  onChangeText={setKrw}
                  placeholder="카드 명세서의 원화 금액"
                  keyboardType="number-pad"
                  accessibilityLabel="원화 금액"
                />
              </FormField>
            ) : null}
            <Row gap="md">
              <Button
                label={holding.reason === 'duplicate' ? '같은 결제예요' : '넣지 않기'}
                variant="secondary"
                style={styles.action}
                onPress={() => {
                  dismissPending(holding);
                  closeHolding();
                }}
              />
              {holding.reason === 'cancel-unmatched' ? null : (
                <Button
                  label={holding.reason === 'duplicate' ? '따로 기록' : '기록'}
                  style={styles.action}
                  muted={holding.reason === 'foreign' && krwAmount <= 0}
                  onPress={() => {
                    if (holding.reason === 'foreign' && krwAmount <= 0) return;

                    acceptPending(holding, holding.reason === 'foreign' ? krwAmount : holding.amount);
                    closeHolding();
                  }}
                />
              )}
            </Row>
          </Stack>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visible={linking != null}
        title={linking ? `${linking} 연결` : undefined}
        onClose={() => setLinking(null)}
      >
        {linking ? (
          <Stack>
            {linkable.map((method) => (
              <SheetOption
                key={method.id}
                label={method.name}
                value={method.captureAlias ?? undefined}
                onPress={() => {
                  linkCard(linking, method.id);
                  setLinking(null);
                }}
              />
            ))}
            <View style={styles.newMethod}>
              <TextButton
                label="새 결제수단 만들기"
                onPress={() => {
                  setLinking(null);
                  router.push(`/payment-method/new?alias=${encodeURIComponent(linking)}`);
                }}
              />
            </View>
            <SettingRow
              label="연결하지 않기"
              divider
              onPress={() => {
                forgetUnlinked(linking);
                setLinking(null);
              }}
            />
          </Stack>
        ) : null}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  newMethod: { alignItems: 'center', paddingTop: space.xl },
  content: { paddingHorizontal: screenPadding, paddingBottom: space['7xl'] },
  group: { paddingBottom: space.md },
  wrap: { flexWrap: 'wrap' },
  action: { flex: 1 },
});
