import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { expenseCategories, incomeCategories } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { isCard, type PaymentMethod } from '@/entities/payment-method/model';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { toDateKey, type TransactionType } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { notifyAfterRecord } from '@/features/notification';
import { relativeDay, won } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  AmountText,
  BottomSheet,
  Button,
  Chip,
  Divider,
  FieldButton,
  FormField,
  IconButton,
  IconCard,
  IconClose,
  IconPencil,
  IconWallet,
  Keypad,
  Row,
  type SegmentItem,
  Segmented,
  Stack,
  Text,
  TextButton,
  TextField,
  Toast,
} from '@/shared/ui';

const TYPES: SegmentItem<TransactionType>[] = [
  { value: 'expense', label: '지출' },
  { value: 'income', label: '수입' },
];

/** 오늘부터 거슬러 4일. 날짜 선택기를 띄우지 않고 한 번에 고르게 한다. */
const DAY_OFFSETS = [0, -1, -2, -3];

/** 목록 끝 여백. 이만큼만 가려진 것은 넘친 것으로 치지 않는다. */
const FORM_END = space['3xl'];

/** 저장 버튼 영역 높이. 토스트는 이 위에 뜬다. */
const FOOTER = 68;

/** 토스트를 읽을 시간. 더 짧으면 글자를 못 읽고, 더 길면 화면이 멈춘 것처럼 보인다. */
const TOAST_MS = 1100;

function dateAt(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);

  return toDateKey(d);
}

export default function AddScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = useLedger((s) => (id ? s.transactions.find((t) => t.id === id) : undefined));
  const add = useLedger((s) => s.add);
  const update = useLedger((s) => s.update);
  const methods = usePaymentMethods((s) => s.methods);
  const allCategories = useCategories();

  const [type, setType] = useState<TransactionType>(editing?.type ?? 'expense');
  const [amount, setAmount] = useState(editing ? String(editing.amount) : '');
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? 'cafe');
  const [paymentMethodId, setPaymentMethodId] = useState<string | null>(
    editing ? editing.paymentMethodId : (methods[0]?.id ?? null),
  );
  const [merchant, setMerchant] = useState(editing?.merchant ?? '');
  const [date, setDate] = useState(editing?.date ?? dateAt(0));
  const [memo, setMemo] = useState(editing?.memo ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [detail, setDetail] = useState(false);
  const [formHeight, setFormHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);

  const categories =
    type === 'expense' ? expenseCategories(allCategories) : incomeCategories(allCategories);
  const parsed = Number(amount);
  const canSave = Number.isSafeInteger(parsed) && parsed > 0;
  const scrolls = contentHeight - formHeight > FORM_END;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const selectType = (next: TransactionType) => {
    setType(next);
    setCategoryId(next === 'expense' ? 'cafe' : 'salary');
  };

  const onSave = () => {
    if (!canSave) {
      setError('금액을 입력해주세요');

      return;
    }

    const input = {
      type,
      amount: parsed,
      categoryId,
      paymentMethodId: type === 'expense' ? paymentMethodId : null,
      merchant: merchant.trim(),
      memo: memo.trim(),
      date,
      autoRecorded: editing?.autoRecorded ?? false,
    };

    try {
      if (editing) update(editing.id, input);
      else add(input);
    } catch {
      // 저장이 실패하면 화면을 닫지 않는다. 닫아버리면 쓴 내용이 통째로 사라진다.
      setError('저장하지 못했어요. 다시 시도해주세요');

      return;
    }

    setError(null);

    // 큰 지출·예산 초과는 지금 판정된다. 미래에 다시 계산할 이유가 없다.
    notifyAfterRecord(input).catch(() => undefined);

    setSaved(
      `${won(parsed)}원 ${type === 'expense' ? '지출' : '수입'}을 ${editing ? '수정' : '기록'}했어요`,
    );
    setTimeout(close, TOAST_MS);
  };

  const detailSummary = [merchant.trim(), memo.trim(), date === dateAt(0) ? null : date.slice(5)]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={[styles.fill, { backgroundColor: c.surface }]}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.fill}>
        <View style={styles.topbar}>
          <Segmented items={TYPES} value={type} onChange={selectType} width={180} />
          <View style={styles.close}>
            <IconButton label="닫기" onPress={close}>
              <IconClose size={24} color={c.ink} />
            </IconButton>
          </View>
        </View>

        <Stack center style={styles.amount}>
          <View
            accessible
            accessibilityLabel={`${type === 'expense' ? '지출' : '수입'} 금액 ${canSave ? won(parsed) : '0'}원`}
          >
            <AmountText
              value={canSave ? won(parsed) : '0'}
              size="title1"
              color={canSave ? 'ink' : 'inkFaint'}
            />
          </View>
          {error ? (
            <Text
              variant="label1"
              weight="medium"
              color="negative"
              accessibilityLiveRegion="polite"
            >
              {error}
            </Text>
          ) : null}
        </Stack>

        <ScrollView
          style={styles.fill}
          contentContainerStyle={styles.form}
          showsVerticalScrollIndicator={false}
          onLayout={(e) => setFormHeight(e.nativeEvent.layout.height)}
          onContentSizeChange={(_, height) => setContentHeight(height)}
        >
          <FormField label="카테고리">
            <Row gap="md" style={styles.wrap}>
              {categories.map((cat) => (
                <Chip
                  key={cat.id}
                  label={cat.label}
                  selected={cat.id === categoryId}
                  onPress={() => setCategoryId(cat.id)}
                />
              ))}
            </Row>
          </FormField>

          {type === 'expense' ? (
            <FormField
              label="결제수단"
              trailing={
                <TextButton
                  label="관리"
                  size="small"
                  color="inkMuted"
                  onPress={() => router.push('/payment-methods')}
                />
              }
            >
              <Row gap="md" style={styles.wrap}>
                {methods.map((m) => (
                  <Chip
                    key={m.id}
                    label={m.name}
                    selected={m.id === paymentMethodId}
                    icon={<MethodIcon method={m} selected={m.id === paymentMethodId} />}
                    onPress={() => setPaymentMethodId(m.id)}
                  />
                ))}
              </Row>
            </FormField>
          ) : null}
        </ScrollView>

        <Divider style={scrolls ? undefined : styles.hidden} />
        <View style={styles.detail}>
          <FieldButton
            leading={<IconPencil size={20} color={c.inkMuted} />}
            value={detailSummary}
            placeholder="결제처 · 메모 · 날짜"
            onPress={() => setDetail(true)}
          />
        </View>
        <Divider />
        <Keypad
          value={amount}
          onChange={(next) => {
            setAmount(next);
            if (error) setError(null);
          }}
        />

        <View style={styles.footer}>
          <Button label={editing ? '수정하기' : '저장하기'} muted={!canSave} onPress={onSave} />
        </View>
      </SafeAreaView>

      {saved ? <Toast message={saved} offset={FOOTER} /> : null}

      <BottomSheet visible={detail} title="추가 정보" onClose={() => setDetail(false)}>
        <Stack gap="3xl" style={styles.sheet}>
      <FormField label={type === 'expense' ? '결제처' : '보낸 곳'}>
        <TextField
          value={merchant}
          onChangeText={setMerchant}
          placeholder={type === 'expense' ? '스타벅스' : '급여'}
          accessibilityLabel="결제처"
        />
      </FormField>
      <FormField label="메모">
        <TextField
          value={memo}
          onChangeText={setMemo}
          placeholder="입력"
          accessibilityLabel="메모"
        />
      </FormField>
      <FormField label="날짜">
        <Row gap="md">
          {DAY_OFFSETS.map((value) => (
            <Chip
              key={value}
              label={relativeDay(value)}
              selected={dateAt(value) === date}
              onPress={() => setDate(dateAt(value))}
            />
          ))}
        </Row>
      </FormField>
          <Button label="확인" onPress={() => setDetail(false)} />
        </Stack>
      </BottomSheet>
    </View>
  );
}

function MethodIcon({ method, selected }: { method: PaymentMethod; selected: boolean }) {
  const c = useColors();
  const color = selected ? c.brand : c.ink;

  return isCard(method) ? <IconCard size={14} color={color} /> : <IconWallet size={14} color={color} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  topbar: { minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', left: space.lg },
  amount: { paddingTop: space.xs, paddingBottom: space['3xl'] },
  form: { paddingHorizontal: screenPadding, paddingBottom: FORM_END, gap: space['3xl'] },
  hidden: { opacity: 0 },
  detail: { paddingHorizontal: screenPadding, paddingTop: space.md, paddingBottom: space['3xl'] },
  wrap: { flexWrap: 'wrap' },
  footer: { height: FOOTER, paddingHorizontal: screenPadding, justifyContent: 'center' },
  sheet: { paddingTop: space.md },
});
