import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CATEGORY_ICONS, CATEGORY_TINTS, ICON_NAME, type IconKey, TINT_NAME } from '@/entities/category/model';
import { useCategoryStore } from '@/entities/category/store';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  Button,
  CategoryIcon,
  FormField,
  IconCheck,
  KeyboardFrame,
  Row,
  ScreenHeader,
  Stack,
  Text,
  TextField,
  ToggleRow,
} from '@/shared/ui';

export default function CategoryNew() {
  const c = useColors();
  const add = useCategoryStore((s) => s.add);

  const [label, setLabel] = useState('');
  const [icon, setIcon] = useState<IconKey>('utensils');
  const [tintIndex, setTintIndex] = useState(0);
  const [income, setIncome] = useState(false);

  const tint = CATEGORY_TINTS[tintIndex];
  const canSave = label.trim().length > 0;

  const save = () => {
    if (!canSave) return;
    add({ label: label.trim(), icon, ...tint, income: income || undefined });
    router.back();
  };

  return (
    <>
      <ScreenHeader title="카테고리 추가" />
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

            <ToggleRow label="수입 카테고리" on={income} onChange={setIncome} />
          </Stack>
        </ScrollView>

        <ActionArea>
          <Button label="추가하기" muted={!canSave} onPress={save} />
        </ActionArea>
      </KeyboardFrame>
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
