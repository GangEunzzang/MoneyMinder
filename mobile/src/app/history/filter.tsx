import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { expenseCategories } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import {
  EMPTY,
  type Filter,
  type Range,
  RANGE_LABEL,
  type TypeFilter,
  useFilter,
} from '@/entities/filter/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { screenPadding, space } from '@/shared/theme';
import {
  ActionArea,
  Button,
  Chip,
  FormField,
  Row,
  ScreenHeader,
  TextButton,
} from '@/shared/ui';

const RANGES: Range[] = ['month', 'prevMonth', 'quarter', 'all'];
const TYPES: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'expense', label: '지출' },
  { value: 'income', label: '수입' },
];

function toggle(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

export default function HistoryFilter() {
  const categories = useCategories();
  const methods = usePaymentMethods((s) => s.methods);
  const current = useFilter((s) => s.filter);
  const apply = useFilter((s) => s.apply);

  const [draft, setDraft] = useState<Filter>(current);

  const patch = (next: Partial<Filter>) => setDraft({ ...draft, ...next });

  return (
    <>
      <ScreenHeader
        title="필터"
        right={
          <TextButton
            label="초기화"
            size="small"
            color="inkMuted"
            onPress={() => setDraft(EMPTY)}
          />
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <FormField label="기간">
          <Row gap="md" style={styles.wrap}>
            {RANGES.map((r) => (
              <Chip
                key={r}
                label={RANGE_LABEL[r]}
                selected={draft.range === r}
                onPress={() => patch({ range: r })}
              />
            ))}
          </Row>
        </FormField>

        <FormField label="유형">
          <Row gap="md" style={styles.wrap}>
            {TYPES.map((t) => (
              <Chip
                key={t.value}
                label={t.label}
                selected={draft.type === t.value}
                onPress={() => patch({ type: t.value })}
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
                selected={draft.categoryIds.includes(cat.id)}
                onPress={() => patch({ categoryIds: toggle(draft.categoryIds, cat.id) })}
              />
            ))}
          </Row>
        </FormField>

        <FormField label="결제수단">
          <Row gap="md" style={styles.wrap}>
            {methods.map((m) => (
              <Chip
                key={m.id}
                label={m.name}
                selected={draft.methodIds.includes(m.id)}
                onPress={() => patch({ methodIds: toggle(draft.methodIds, m.id) })}
              />
            ))}
          </Row>
        </FormField>
      </ScrollView>
      <ActionArea>
        <Button
          label="적용하기"
          onPress={() => {
            apply(draft);
            router.back();
          }}
        />
      </ActionArea>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: screenPadding,
    paddingTop: space.xl,
    paddingBottom: space['5xl'],
    gap: space['5xl'],
  },
  wrap: { flexWrap: 'wrap' },
});
