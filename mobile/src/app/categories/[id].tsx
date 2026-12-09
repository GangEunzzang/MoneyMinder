import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CATEGORY_ICONS, CATEGORY_TINTS, ICON_NAME, type IconKey, SEED_CATEGORIES, TINT_NAME } from '@/entities/category/model';
import { useCategories, useCategoryStore } from '@/entities/category/store';
import { useLedger } from '@/entities/transaction/store';
import { withParticle } from '@/shared/lib/format';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  Button,
  CategoryIcon,
  ConfirmDialog,
  EmptyState,
  FormField,
  IconCheck,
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
  const c = useColors();
  const categories = useCategories();
  const update = useCategoryStore((s) => s.update);
  const remove = useCategoryStore((s) => s.remove);
  const transactions = useLedger((s) => s.transactions);

  const existing = categories.find((cat) => cat.id === id);
  const [label, setLabel] = useState(existing?.label ?? '');
  const [icon, setIcon] = useState<IconKey>(existing?.icon ?? 'utensils');
  const [tintIndex, setTintIndex] = useState(() =>
    Math.max(
      0,
      CATEGORY_TINTS.findIndex((t) => t.tint === existing?.tint),
    ),
  );
  const [removing, setRemoving] = useState(false);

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

  const tint = CATEGORY_TINTS[tintIndex];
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
                onChangeText={setLabel}
                placeholder="카페·간식"
                accessibilityLabel="카테고리 이름"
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
              <Row gap="xl" style={styles.wrap}>
                {CATEGORY_TINTS.map((t, i) => (
                  <Pressable
                    key={t.tint}
                    accessibilityRole="button"
                    accessibilityState={{ selected: i === tintIndex }}
                    accessibilityLabel={TINT_NAME[t.tint] ?? '색'}
                    onPress={() => setTintIndex(i)}
                  >
                    <View style={[styles.swatch, { backgroundColor: c[t.tint] }]}>
                      {i === tintIndex ? <IconCheck size={18} color={c.onColor} strokeWidth={2.6} /> : null}
                    </View>
                  </Pressable>
                ))}
              </Row>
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
  swatch: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
