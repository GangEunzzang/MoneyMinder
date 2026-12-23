import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { aliasHolder, CAPTURE_ALIAS_MAX, KIND_LABEL, type PaymentKind } from '@/entities/payment-method/model';
import { TINT_NAME } from '@/entities/category/model';
import { useAppState } from '@/entities/app/store';
import { CardFace } from '@/entities/payment-method/CardFace';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { useLatestId } from '@/entities/unsent/store';
import { linkCard } from '@/features/capture';
import { clip, LIMIT } from '@/shared/lib/clip';
import type { ColorName } from '@/shared/theme';
import { DEEP_TINTS, radius, screenPadding, space } from '@/shared/theme';
import {
  ColorPick,
  ActionArea,
  Button,
  ConfirmDialog,
  DayPickerSheet,
  FieldButton,
  FormField,
  KeyboardFrame,
  Note,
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

export default function PaymentMethodForm() {
  const add = usePaymentMethods((s) => s.add);
  const update = usePaymentMethods((s) => s.update);
  const methods = usePaymentMethods((s) => s.methods);
  const params = useLocalSearchParams<{ alias?: string; id?: string }>();
  // id 가 오면 그 결제수단을 고친다. 결제 알림 이름은 상세 화면에서 따로 바꾼다(다른 수단과 옮기는 확인이 거기 있다).
  const editingId = useLatestId('method', params.id);
  const editing = editingId ? methods.find((m) => m.id === editingId) : undefined;
  const [movingFrom, setMovingFrom] = useState<string | null>(null);
  const [kind, setKind] = useState<PaymentKind>(editing?.kind ?? 'card');
  const [name, setName] = useState(editing?.name ?? '');
  const [color, setColor] = useState<ColorName>(editing?.color ?? 'hueVioletDeep');
  const recentColors = useAppState((st) => st.recentColors) as ColorName[];
  const rememberColor = useAppState((st) => st.rememberColor);
  const [billingDay, setBillingDay] = useState<number | null>(editing?.billingDay ?? null);
  const [dayOpen, setDayOpen] = useState(false);
  const [alias, setAlias] = useState(params.alias ?? '');

  const canSave = name.trim().length > 0;

  const captureAlias = kind === 'cash' ? null : alias.trim() || null;

  const onSave = () => {
    if (!canSave) return;

    if (editing) {
      update(editing.id, { name: name.trim(), kind, color, billingDay: kind === 'card' ? billingDay : null });
      router.back();

      return;
    }

    const holder = captureAlias ? aliasHolder(methods, captureAlias) : undefined;

    if (holder) setMovingFrom(holder.name);
    else save();
  };

  const save = () => {
    const id = `pm-${Date.now().toString(36)}`;

    add({ id, name: name.trim(), kind, color, billingDay: kind === 'card' ? billingDay : null, captureAlias: null });
    // 표시는 한 수단에만 붙는다. 다른 수단이 쥐고 있으면 물어본 뒤 풀고, 이 카드로 들어온 기록도 채운다.
    if (captureAlias) linkCard(captureAlias, id);
    router.back();
  };

  return (
    <>
      <ScreenHeader title={editing ? '결제수단 수정' : '결제수단 추가'} />
      <KeyboardFrame>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Stack gap="5xl">
            <CardFace
              name={name.trim()}
              kind={kind}
              color={color}
              caption={
                kind === 'card'
                  ? billingDay
                    ? `신용카드 · 매월 ${billingDay}일`
                    : '체크카드'
                  : KIND_LABEL[kind]
              }
            />

            <Segmented items={KINDS} value={kind} onChange={setKind} />

            <FormField label={`${KIND_LABEL[kind]} 이름`}>
              <TextField
                value={name}
                onChangeText={(next) => setName(clip(next, LIMIT.name))}
                placeholder={kind === 'card' ? '신한체크' : '카카오뱅크'}
                accessibilityLabel="이름"
                maxLength={LIMIT.name}
              />
            </FormField>

            {kind === 'card' ? (
              <FormField label="결제일">
                <FieldButton
                  value={billingDay ? `신용카드 · 매월 ${billingDay}일 결제` : '체크카드 · 바로 출금'}
                  placeholder="결제일"
                  onPress={() => setDayOpen(true)}
                />
              </FormField>
            ) : null}

            {kind === 'cash' || editing ? null : (
              <FormField label="결제 알림에 적히는 이름">
                <TextField
                  value={alias}
                  onChangeText={setAlias}
                  placeholder="신한 1234"
                  accessibilityLabel="결제 알림에 적히는 이름"
                  autoCorrect={false}
                  maxLength={CAPTURE_ALIAS_MAX}
                />
              </FormField>
            )}

            <FormField label="색상">
              <ColorPick
                value={color}
                onChange={(next) => {
                  setColor(next);
                  rememberColor(next);
                }}
                choices={DEEP_TINTS}
                suggested={recentColors.filter((k) => DEEP_TINTS.includes(k))}
                shape="card"
                names={TINT_NAME}
              />
            </FormField>
          </Stack>

          {kind === 'cash' || editing ? null : (
            <Note>자동기록은 이 이름으로 결제수단을 찾아요. 결제 알림에 적힌 카드사와 카드 끝 네 자리를 넣어 주세요.</Note>
          )}
        </ScrollView>

        <ActionArea>
          <Button label="저장" muted={!canSave} onPress={onSave} />
        </ActionArea>
      </KeyboardFrame>

      <DayPickerSheet
        visible={dayOpen}
        title="카드 결제일"
        value={billingDay}
        noneLabel="체크카드 · 바로 출금"
        onPick={(day) => {
          setBillingDay(day);
          setDayOpen(false);
        }}
        onClose={() => setDayOpen(false)}
      />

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
