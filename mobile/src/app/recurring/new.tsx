import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { expenseCategories } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { useRecurring } from '@/entities/recurring/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { won } from '@/shared/lib/format';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  AmountText,
  Band,
  BottomSheet,
  Button,
  Chip,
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

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const WEEK = 7;

export default function NewRecurring() {
  const c = useColors();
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
  const startDay = fromDay >= 1 && fromDay <= 31 ? fromDay : new Date().getDate();

  const [amount, setAmount] = useState(from.amount ?? '');
  const [name, setName] = useState(from.name ?? '');
  const [cycleDay, setCycleDay] = useState(startDay);
  const [amountOpen, setAmountOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [dayOpen, setDayOpen] = useState(false);
  const [categoryId, setCategoryId] = useState(from.categoryId ?? 'subscription');
  const [paymentMethodId, setPaymentMethodId] = useState<string | null>(methods[0]?.id ?? null);
  const [autoRecord, setAutoRecord] = useState(true);
  const [remind, setRemind] = useState(true);

  const parsed = Number(amount);
  const canSaveAmount = Number.isSafeInteger(parsed) && parsed > 0;
  const canSave = name.trim().length > 0 && canSaveAmount;
  const draftValue = Number(draft);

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

      <BottomSheet visible={dayOpen} title="결제일" onClose={() => setDayOpen(false)}>
        <View style={styles.days}>
          {DAYS.map((day) => {
            const on = day === cycleDay;

            return (
              <Pressable
                key={day}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${day}일`}
                onPress={() => {
                  setCycleDay(day);
                  setDayOpen(false);
                }}
                style={styles.dayCell}
              >
                <View style={[styles.day, on && { backgroundColor: c.brandFill }]}>
                  <Text variant="body2" weight={on ? 'bold' : 'regular'} color={on ? 'onColor' : 'ink'}>
                    {day}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text variant="label2" color="inkMuted" style={styles.dayNote}>
          29 · 30 · 31일은 그날이 없는 달엔 말일에 기록돼요
        </Text>
      </BottomSheet>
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
  days: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: space.md },
  dayCell: { width: `${100 / WEEK}%`, alignItems: 'center', paddingVertical: space.xs },
  day: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  dayNote: { paddingTop: space.xl },
  toggles: { paddingVertical: space.md },
});
