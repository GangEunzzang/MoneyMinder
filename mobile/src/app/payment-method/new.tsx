import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { aliasHolder, KIND_LABEL, type PaymentKind } from '@/entities/payment-method/model';
import { TINT_NAME } from '@/entities/category/model';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { linkCard } from '@/features/capture';
import type { ColorName } from '@/shared/theme';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  Button,
  ConfirmDialog,
  FormField,
  IconCheck,
  KeyboardFrame,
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
  const methods = usePaymentMethods((s) => s.methods);
  const [movingFrom, setMovingFrom] = useState<string | null>(null);
  const [kind, setKind] = useState<PaymentKind>('card');
  const [name, setName] = useState('');
  const [color, setColor] = useState<ColorName>('violet');
  const params = useLocalSearchParams<{ alias?: string }>();
  const [alias, setAlias] = useState(params.alias ?? '');

  const canSave = name.trim().length > 0;

  const captureAlias = kind === 'cash' ? null : alias.trim() || null;

  const onSave = () => {
    if (!canSave) return;

    const holder = captureAlias ? aliasHolder(methods, captureAlias) : undefined;

    if (holder) setMovingFrom(holder.name);
    else save();
  };

  const save = () => {
    const id = `pm-${Date.now().toString(36)}`;

    add({ id, name: name.trim(), kind, color, billingDay: null, captureAlias: null });
    // 표시는 한 수단에만 붙는다. 다른 수단이 쥐고 있으면 물어본 뒤 풀고, 이 카드로 들어온 기록도 채운다.
    if (captureAlias) linkCard(captureAlias, id);
    router.back();
  };

  return (
    <>
      <ScreenHeader title="결제수단 추가" />
      <KeyboardFrame>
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

            {kind === 'cash' ? null : (
              <FormField label="결제 알림에 적히는 이름">
                <TextField
                  value={alias}
                  onChangeText={setAlias}
                  placeholder="신한 1234"
                  accessibilityLabel="결제 알림에 적히는 이름"
                  autoCorrect={false}
                />
              </FormField>
            )}

            <FormField label="색상">
              <Row gap="xl" style={styles.wrap}>
                {SWATCHES.map((s) => (
                  <Pressable
                    key={s}
                    accessibilityRole="button"
                    accessibilityState={{ selected: s === color }}
                    accessibilityLabel={TINT_NAME[s] ?? '색'}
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
          <Note>자동기록은 이 이름으로 결제수단을 찾아요. 결제 알림에 적힌 카드사와 카드 끝 네 자리를 넣어 주세요.</Note>
        </ScrollView>

        <ActionArea>
          <Button label="저장" muted={!canSave} onPress={onSave} />
        </ActionArea>
      </KeyboardFrame>

      <ConfirmDialog
        visible={movingFrom != null}
        title={`'${captureAlias ?? ''}' 연결을 옮길까요?`}
        message={
          movingFrom ? `${movingFrom}에 연결된 이름이에요.\n${movingFrom}의 연결은 끊겨요` : ''
        }
        confirmLabel="옮기기"
        tone="primary"
        onCancel={() => setMovingFrom(null)}
        onConfirm={() => {
          setMovingFrom(null);
          save();
        }}
      />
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
