import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { api } from '@/shared/lib/api';
import { createWithKey, newClientKey } from '@/shared/lib/clientKey';
import { relativeDay, toDateKey, won } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  AmountSheet,
  Button,
  Chip,
  DateGrid,
  FieldButton,
  FormField,
  IconCalendar,
  KeyboardFrame,
  Note,
  Row,
  ScreenHeader,
  Snackbar,
  Stack,
  TextField,
} from '@/shared/ui';

const DAY_OFFSETS = [0, -1];

function dateAt(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);

  return toDateKey(d);
}

export default function NewAsset() {
  const c = useColors();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState(0);
  const [asOf, setAsOf] = useState(dateAt(0));
  const [amountOpen, setAmountOpen] = useState(false);
  const [calendar, setCalendar] = useState(false);
  const [clientKey] = useState(newClientKey);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const ready = name.trim().length > 0 && amount > 0;
  const otherDay = !DAY_OFFSETS.some((o) => dateAt(o) === asOf);

  const save = () => {
    if (!ready || saving) return;
    setSaving(true);

    const input = { name: name.trim(), amount, asOf, kind: 'BANK' as const };

    createWithKey(() => api.assets.create({ ...input, clientKey }))
      // 앞서 답을 잃은 저장이 서버에 있으면 그것이 온다. 그 사이 고친 값으로 맞춘다.
      .then((saved) =>
        saved.name === input.name && saved.amount === input.amount && saved.asOf === input.asOf
          ? saved
          : api.assets.update(saved.assetId, input),
      )
      .then((saved) => router.replace(`/assets/${saved.assetId}`))
      .catch(() => {
        setSaving(false);
        setFailed(true);
      });
  };

  return (
    <KeyboardFrame>
      <ScreenHeader title="자산 추가" />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Stack gap="3xl">
          <FormField label="이름">
            <TextField
              value={name}
              onChangeText={setName}
              placeholder="내 파킹통장"
              accessibilityLabel="자산 이름"
              maxLength={20}
            />
          </FormField>
          <FormField label="금액">
            <FieldButton
              value={amount > 0 ? `${won(amount)}원` : ''}
              placeholder="얼마인가요?"
              onPress={() => setAmountOpen(true)}
            />
          </FormField>
          <FormField label="기준일">
            <Stack gap="xl">
              <Row gap="md">
                {DAY_OFFSETS.map((o) => (
                  <Chip
                    key={o}
                    label={relativeDay(o)}
                    selected={dateAt(o) === asOf && !calendar}
                    onPress={() => {
                      setAsOf(dateAt(o));
                      setCalendar(false);
                    }}
                  />
                ))}
                <Chip
                  label={otherDay ? `${Number(asOf.slice(5, 7))}월 ${Number(asOf.slice(8))}일` : '다른 날'}
                  icon={<IconCalendar size={16} color={otherDay || calendar ? c.brand : c.inkSoft} />}
                  selected={otherDay || calendar}
                  onPress={() => setCalendar((v) => !v)}
                />
              </Row>
              {calendar ? (
                <DateGrid
                  value={asOf}
                  max={dateAt(0)}
                  onChange={(next) => {
                    setAsOf(next);
                    setCalendar(false);
                  }}
                />
              ) : null}
            </Stack>
          </FormField>
        </Stack>
        <Note>실제 계좌와 연결하지 않아요 · 금액이 바뀌면 직접 고쳐요</Note>
      </ScrollView>
      <ActionArea>
        <Button label="저장" muted={!ready || saving} onPress={save} />
      </ActionArea>

      <Snackbar
        visible={failed}
        heading="자산을 저장하지 못했어요"
        description="연결되면 다시 시도해 주세요"
        onDismiss={() => setFailed(false)}
      />

      <AmountSheet
        visible={amountOpen}
        title="자산 금액"
        value={amount}
        onClose={() => setAmountOpen(false)}
        onConfirm={(next) => {
          setAmount(next);
          setAmountOpen(false);
        }}
      />
    </KeyboardFrame>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: screenPadding, paddingTop: space.xl },
});
