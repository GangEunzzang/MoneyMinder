import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { expenseCategories } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { useRecurring } from '@/entities/recurring/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { won } from '@/shared/lib/format';
import { screenPadding, space } from '@/shared/theme';
import {
  ActionArea,
  AmountField,
  Band,
  Button,
  Chip,
  FormField,
  KeyboardFrame,
  Row,
  ScreenHeader,
  Stack,
  Text,
  TextField,
  ToggleRow,
} from '@/shared/ui';

const CYCLE_DAYS = [1, 5, 10, 15, 20, 25] as const;

export default function NewRecurring() {
  const categories = useCategories();
  const add = useRecurring((s) => s.add);
  const methods = usePaymentMethods((s) => s.methods);

  const from = useLocalSearchParams<{
    amount?: string;
    name?: string;
    day?: string;
    categoryId?: string;
    paidMonth?: string;
  }>();
  const fromDay = Number(from.day);

  const [amount, setAmount] = useState(from.amount ?? '');
  const [name, setName] = useState(from.name ?? '');
  const [cycleDay, setCycleDay] = useState(
    CYCLE_DAYS.reduce((best, d) => (Math.abs(d - fromDay) < Math.abs(best - fromDay) ? d : best), 5 as number),
  );
  const [categoryId, setCategoryId] = useState(from.categoryId ?? 'subscription');
  const [paymentMethodId, setPaymentMethodId] = useState<string | null>(methods[0]?.id ?? null);
  const [autoRecord, setAutoRecord] = useState(true);
  const [remind, setRemind] = useState(true);

  const parsed = Number(amount);
  const canSave = name.trim().length > 0 && Number.isSafeInteger(parsed) && parsed > 0;

  const onSave = () => {
    if (!canSave) return;
    add({
      id: `rec-${Date.now().toString(36)}`,
      name: name.trim(),
      amount: parsed,
      cycleDay,
      categoryId,
      paymentMethodId,
      autoRecord,
      remindBeforeDays: remind ? 3 : 0,
      // 거래에서 등록하면 그 달은 이미 기록돼 있다. 같은 달에 자동기록이 또 생기지 않게 한다.
      lastRecordedMonth: from.paidMonth ?? null,
    });
    router.back();
  };

  return (
    <>
      <ScreenHeader title="고정 지출 추가" />
      <KeyboardFrame>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <AmountField eyebrow="매월 나가는 금액" value={amount} onChange={setAmount} />

          <Stack gap="5xl" style={styles.form}>
            <FormField label="이름">
              <TextField
                value={name}
                onChangeText={setName}
                placeholder="예: 넷플릭스"
                accessibilityLabel="이름"
              />
            </FormField>

            <FormField
              label="결제 주기"
              trailing={
                <Text variant="label1" color="inkMuted">
                  매월 {cycleDay}일
                </Text>
              }
            >
              <Row gap="md" style={styles.wrap}>
                {CYCLE_DAYS.map((day) => (
                  <Chip
                    key={day}
                    label={`${day}일`}
                    selected={day === cycleDay}
                    onPress={() => setCycleDay(day)}
                  />
                ))}
              </Row>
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
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
  form: { paddingBottom: space['5xl'] },
  wrap: { flexWrap: 'wrap' },
  toggles: { paddingVertical: space.md },
});
