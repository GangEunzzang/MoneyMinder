import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { KIND_LABEL, type PaymentKind } from '@/entities/payment-method/model';
import { usePaymentMethods } from '@/entities/payment-method/store';
import type { ColorName } from '@/shared/theme';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  Button,
  FormField,
  IconCheck,
  Note,
  Row,
  ScreenHeader,
  Segmented,
  Stack,
  TextField,
  type SegmentItem,
} from '@/shared/ui';

const KINDS: SegmentItem<PaymentKind>[] = (['card', 'cash', 'account'] as const).map((value) => ({
  value,
  label: KIND_LABEL[value],
}));

const SWATCHES: ColorName[] = ['violet', 'violetDeep', 'mint', 'peach', 'red', 'mist'];

export default function NewPaymentMethod() {
  const c = useColors();
  const add = usePaymentMethods((s) => s.add);
  const [kind, setKind] = useState<PaymentKind>('card');
  const [name, setName] = useState('');
  const [color, setColor] = useState<ColorName>('violet');

  const canSave = name.trim().length > 0;

  const onSave = () => {
    if (!canSave) return;
    add({ id: `pm-${Date.now().toString(36)}`, name: name.trim(), kind, color, billingDay: null });
    router.back();
  };

  return (
    <>
      <ScreenHeader title="결제수단 추가" />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Stack gap="5xl">
          <Segmented items={KINDS} value={kind} onChange={setKind} />

          <FormField label={`${KIND_LABEL[kind]} 이름`}>
            <TextField
              value={name}
              onChangeText={setName}
              placeholder={kind === 'card' ? '신한체크' : '카카오뱅크'}
              accessibilityLabel="이름"
            />
          </FormField>

          <FormField label="색상">
            <Row gap="xl" style={styles.wrap}>
              {SWATCHES.map((s) => (
                <Pressable
                  key={s}
                  accessibilityRole="button"
                  accessibilityState={{ selected: s === color }}
                  accessibilityLabel={s}
                  onPress={() => setColor(s)}
                  style={[styles.swatch, { backgroundColor: c[s] }]}
                >
                  {s === color ? <IconCheck size={16} color={c.onColor} /> : null}
                </Pressable>
              ))}
            </Row>
          </FormField>
        </Stack>

        <Note>체크카드 · 현금 · 계좌는 결제일이 없어요</Note>
      </ScrollView>

      <ActionArea>
        <Button label="저장" muted={!canSave} onPress={onSave} />
      </ActionArea>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: screenPadding,
    paddingTop: space.md,
    paddingBottom: space['5xl'],
  },
  wrap: { flexWrap: 'wrap' },
  swatch: {
    width: 44,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
