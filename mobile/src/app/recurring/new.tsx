import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { expenseCategories } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { useRecurring } from '@/entities/recurring/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { won } from '@/shared/lib/format';
import { screenPadding, space } from '@/shared/theme';
import {
  ActionArea,
  AmountText,
  Band,
  BottomSheet,
  Button,
  Chip,
  DayPickerSheet,
  FieldButton,
  FormField,
  Keypad,
  KeyboardFrame,
  Row,
  ScreenHeader,
  Stack,
  Text,
  TextField,
  ToggleRow,
} from '@/shared/ui';


export default function RecurringForm() {
  const categories = useCategories();
  const add = useRecurring((s) => s.add);
  const update = useRecurring((s) => s.update);
  const items = useRecurring((s) => s.items);
  const methods = usePaymentMethods((s) => s.methods);

  const from = useLocalSearchParams<{
    id?: string;
    amount?: string;
    name?: string;
    day?: string;
    categoryId?: string;
    paidMonth?: string;
  }>();
  // id 가 오면 그 고정 지출을 고친다. 없으면 새로 만든다(거래에서 오면 값이 채워져 있다).
  const editing = from.id ? items.find((r) => r.id === from.id) : undefined;
  const fromDay = editing?.cycleDay ?? Number(from.day);
  const startDay = fromDay >= 1 && fromDay <= 31 ? fromDay : new Date().getDate();

  const [amount, setAmount] = useState(editing ? String(editing.amount) : (from.amount ?? ''));
  const [name, setName] = useState(editing?.name ?? from.name ?? '');
  const [cycleDay, setCycleDay] = useState(startDay);
  const [amountOpen, setAmountOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [dayOpen, setDayOpen] = useState(false);
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? from.categoryId ?? 'subscription');
  const [paymentMethodId, setPaymentMethodId] = useState<string | null>(
    editing ? editing.paymentMethodId : (methods[0]?.id ?? null),
  );
  const [autoRecord, setAutoRecord] = useState(editing?.autoRecord ?? true);
  const [remind, setRemind] = useState(editing ? editing.remindBeforeDays > 0 : true);

  const parsed = Number(amount);
  const canSaveAmount = Number.isSafeInteger(parsed) && parsed > 0;
  const canSave = name.trim().length > 0 && canSaveAmount;
  const draftValue = Number(draft);

  const onSave = () => {
    if (!canSave) return;

    const fields = {
      name: name.trim(),
      amount: parsed,
      cycleDay,
      categoryId,
      paymentMethodId,
      autoRecord,
      remindBeforeDays: remind ? editing?.remindBeforeDays || 3 : 0,
    };

    if (editing) {
      update(editing.id, fields);
    } else {
      add({
        id: `rec-${Date.now().toString(36)}`,
        ...fields,
        // 거래에서 등록하면 그 달은 이미 기록돼 있다. 같은 달에 자동기록이 또 생기지 않게 한다.
        lastRecordedMonth: from.paidMonth ?? null,
      });
    }
    router.back();
  };

  return (
    <>
      <ScreenHeader title={editing ? '고정 지출 수정' : '고정 지출 추가'} />
      <KeyboardFrame>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`매월 나가는 금액, ${canSaveAmount ? `${won(parsed)}원` : '입력 안 함'}, 바꾸기`}
            onPress={() => {
              setDraft(amount);
              setAmountOpen(true);
            }}
          >
            <Stack gap="xs" style={styles.amount}>
              <Text variant="label1" weight="medium" color="inkMuted">
                매월 나가는 금액
              </Text>
              <AmountText
                value={canSaveAmount ? won(parsed) : '0'}
                size="title3"
                color={canSaveAmount ? 'ink' : 'inkFaint'}
              />
            </Stack>
          </Pressable>

          <Stack gap="5xl" style={styles.form}>
            <FormField label="이름">
              <TextField
                value={name}
                onChangeText={setName}
                placeholder="예: 넷플릭스"
                accessibilityLabel="이름"
              />
            </FormField>

            <FormField label="결제일">
              <FieldButton
                value={`매월 ${cycleDay}일`}
                placeholder="결제일"
                onPress={() => setDayOpen(true)}
              />
            </FormField>

            <FormField label="카테고리">
              <Row gap="md" style={styles.wrap}>
                {expenseCategories(categories).map((cat) => (
                  <Chip
                    key={cat.id}
                    label={cat.label}
                    selected={cat.id === categoryId}
                    onPress={() => setCategoryId(cat.id)}
                  />
                ))}
              </Row>
            </FormField>

            {methods.length > 0 ? (
              <FormField label="결제수단">
                <Row gap="md" style={styles.wrap}>
                  {methods.map((m) => (
                    <Chip
                      key={m.id}
                      label={m.name}
                      selected={m.id === paymentMethodId}
                      onPress={() => setPaymentMethodId(m.id)}
                    />
                  ))}
                </Row>
              </FormField>
            ) : null}
          </Stack>

          <Band thin />

          <Stack style={styles.toggles}>
            <ToggleRow
              label="결제일에 자동으로 기록"
              hint={
                canSave
                  ? `${name.trim()} ${won(parsed)}원이 매월 ${cycleDay}일 내역에 추가돼요`
                  : '결제일에 내역에 자동으로 쌓여요'
              }
              on={autoRecord}
              onChange={setAutoRecord}
            />
            <ToggleRow label="결제 3일 전 알림" on={remind} onChange={setRemind} />
          </Stack>
        </ScrollView>

        <ActionArea>
          <Button label="저장" muted={!canSave} onPress={onSave} />
        </ActionArea>
      </KeyboardFrame>

      <BottomSheet
        visible={amountOpen}
        title="매월 나가는 금액"
        onClose={() => setAmountOpen(false)}
      >
        <Stack style={styles.sheetAmount}>
          <AmountText
            value={draftValue > 0 ? won(draftValue) : '0'}
            size="title3"
            color={draftValue > 0 ? 'ink' : 'inkFaint'}
          />
        </Stack>
        <Keypad value={draft} onChange={setDraft} />
        <Button
          label="확인"
          style={styles.sheetCta}
          onPress={() => {
            setAmount(draft);
            setAmountOpen(false);
          }}
        />
      </BottomSheet>

      <DayPickerSheet
        visible={dayOpen}
        title="결제일"
        value={cycleDay}
        onPick={(day) => {
          if (day != null) setCycleDay(day);
          setDayOpen(false);
        }}
        onClose={() => setDayOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
  form: { paddingBottom: space['5xl'] },
  wrap: { flexWrap: 'wrap' },
  amount: { paddingVertical: space['3xl'] },
  sheetAmount: { paddingVertical: space['3xl'] },
  sheetCta: { marginTop: space.xl },
  toggles: { paddingVertical: space.md },
});
