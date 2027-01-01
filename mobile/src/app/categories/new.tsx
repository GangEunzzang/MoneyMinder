import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { CATEGORY_ICONS, ICON_NAME, type IconKey, TINT_NAME, tintPair, TINT_CHOICES } from '@/entities/category/model';
import { useAppState } from '@/entities/app/store';
import { useCategoryStore } from '@/entities/category/store';
import { clip, LIMIT } from '@/shared/lib/clip';
import { type ColorName, screenPadding, space } from '@/shared/theme';
import {
  ColorPick,
  ActionArea,
  Button,
  CategoryIcon,
  FormField,
  KeyboardFrame,
  Row,
  ScreenHeader,
  Stack,
  Text,
  TextField,
  ToggleRow,
} from '@/shared/ui';

export default function CategoryNew() {
  const add = useCategoryStore((s) => s.add);

  const [label, setLabel] = useState('');
  const [icon, setIcon] = useState<IconKey>('utensils');
  const [tintColor, setTintColor] = useState<ColorName>('hueViolet');
  const params = useLocalSearchParams<{ income?: string }>();
  const [income, setIncome] = useState(params.income === '1');

  const tint = tintPair(tintColor);
  const recentColors = useAppState((st) => st.recentColors) as ColorName[];
  const rememberColor = useAppState((st) => st.rememberColor);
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
});
