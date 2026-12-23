import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { CATEGORY_ICONS, ICON_NAME, type IconKey, SEED_CATEGORIES, TINT_NAME, tintPair, TINT_CHOICES } from '@/entities/category/model';
import { useAppState } from '@/entities/app/store';
import { useCategories, useCategoryStore } from '@/entities/category/store';
import { useLedger } from '@/entities/transaction/store';
import { withParticle } from '@/shared/lib/format';
import { clip, LIMIT } from '@/shared/lib/clip';
import { type ColorName, screenPadding, space } from '@/shared/theme';
import {
  ColorPick,
  ActionArea,
  Button,
  CategoryIcon,
  ConfirmDialog,
  EmptyState,
  FormField,
  KeyboardFrame,
  Row,
  ScreenHeader,
  SettingRow,
  Stack,
  Text,
  TextField,
} from '@/shared/ui';

/** 시드 카테고리는 지울 수 없다. 기록·미션·고정지출이 이 id 를 참조한다. */
const SEED_IDS = new Set(SEED_CATEGORIES.map((c) => c.id));

export default function CategoryEdit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const categories = useCategories();
  const update = useCategoryStore((s) => s.update);
  const remove = useCategoryStore((s) => s.remove);
  const transactions = useLedger((s) => s.transactions);

  const existing = categories.find((cat) => cat.id === id);
  const [label, setLabel] = useState(existing?.label ?? '');
  const [icon, setIcon] = useState<IconKey>(existing?.icon ?? 'utensils');
  const [tintColor, setTintColor] = useState<ColorName>(existing?.tint ?? 'violet');
  const [removing, setRemoving] = useState(false);
  const recentColors = useAppState((st) => st.recentColors) as ColorName[];
  const rememberColor = useAppState((st) => st.rememberColor);

  if (!existing) {
    return (
      <>
        <ScreenHeader title="카테고리" />
        <EmptyState
          title="삭제된 카테고리예요"
          body="목록에서 다른 카테고리를 골라 주세요"
          actionLabel="돌아가기"
          onAction={() => router.back()}
        />
      </>
    );
  }

  const tint = tintPair(tintColor);
  const canSave = label.trim().length > 0;
  const used = transactions.filter((t) => t.categoryId === existing.id).length;
  const removable = !SEED_IDS.has(existing.id);

  const save = () => {
    if (!canSave) return;
    update(existing.id, { label: label.trim(), icon, ...tint });
    router.back();
  };

  return (
    <>
      <ScreenHeader title="카테고리 편집" />
      <KeyboardFrame>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Stack gap="md" center style={styles.preview}>
            <CategoryIcon icon={icon} tint={tint.tint} tintSoft={tint.tintSoft} size={56} round="card" />
            <Text variant="headline2" weight="bold" color={label.trim() ? 'ink' : 'inkFaint'}>
              {label.trim() || '이름 없음'}
            </Text>
          </Stack>

          <Stack gap="5xl">
            <FormField label="이름">
              <TextField
                value={label}
                onChangeText={(next) => setLabel(clip(next, LIMIT.name))}
                placeholder="카페·간식"
                accessibilityLabel="카테고리 이름"
                maxLength={LIMIT.name}
              />
            </FormField>

            <FormField label="아이콘">
              <Row gap="md" style={styles.wrap}>
                {CATEGORY_ICONS.map((key) => (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: key === icon }}
                    accessibilityLabel={`${ICON_NAME[key]} 아이콘`}
                    onPress={() => setIcon(key)}
                  >
                    <CategoryIcon
                      icon={key}
                      tint={key === icon ? tint.tint : 'inkMuted'}
                      tintSoft={key === icon ? tint.tintSoft : 'fillSoft'}
                      size={48}
                    />
                  </Pressable>
                ))}
              </Row>
            </FormField>

            <FormField label="색상">
              <ColorPick
                value={tintColor}
                onChange={(next) => {
                  setTintColor(next);
                  rememberColor(next);
                }}
                choices={TINT_CHOICES}
                suggested={recentColors}
                names={TINT_NAME}
              />
            </FormField>

            {removable ? (
              <SettingRow label="카테고리 삭제" danger onPress={() => setRemoving(true)} />
            ) : null}
          </Stack>
        </ScrollView>

        <ActionArea>
          <Button label="저장하기" muted={!canSave} onPress={save} />
        </ActionArea>
      </KeyboardFrame>

      <ConfirmDialog
        visible={removing}
        title={`${withParticle(existing.label, '을', '를')} 지울까요?`}
        message={
          used > 0
            ? `기록한 ${used}건은 그대로 남아요.\n분류만 "기타"로 바뀌어요`
            : '이 카테고리로 기록한 내역은 없어요'
        }
        confirmLabel="삭제"
        onCancel={() => setRemoving(false)}
        onConfirm={() => {
          remove(existing.id);
          setRemoving(false);
          router.back();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
  preview: { paddingTop: space.xl, paddingBottom: space['5xl'] },
  wrap: { flexWrap: 'wrap' },
});
