import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { expenseCategories } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { filterMonth, monthKey, sumByCategory } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { percent, won, wonUnit } from '@/shared/lib/format';
import { screenPadding, space } from '@/shared/theme';
import {
  AmountText,
  Band,
  BottomSheet,
  Button,
  CategoryIcon,
  Keypad,
  NumText,
  ProgressBar,
  Row,
  ScreenHeader,
  SectionHeader,
  Stack,
  Summary,
  Text,
} from '@/shared/ui';

export default function BudgetScreen() {
  const categories = useCategories();
  const budget = useLedger((s) => s.budget);
  const categoryBudgets = useLedger((s) => s.categoryBudgets);
  const setCategoryBudget = useLedger((s) => s.setCategoryBudget);
  const transactions = useLedger((s) => s.transactions);

  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const spend = useMemo(
    () => sumByCategory(filterMonth(transactions, monthKey(new Date()))),
    [transactions],
  );

  const rows = expenseCategories(categories);
  const allocated = rows.reduce((sum, cat) => sum + (categoryBudgets[cat.id] ?? 0), 0);
  const left = budget - allocated;
  const editingCat = editing ? rows.find((cat) => cat.id === editing) : null;

  const open = (id: string) => {
    setEditing(id);
    setDraft(String(categoryBudgets[id] ?? ''));
  };

  const commit = () => {
    if (editing) setCategoryBudget(editing, Number(draft) || 0);
    setEditing(null);
  };

  return (
    <>
      <ScreenHeader title="예산 설정" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Summary
          label="이번 달 총 예산"
          value={won(budget)}
          trailing={
            <Button
              label="변경"
              variant="secondary"
              size="small"
              onPress={() => router.push('/budget-setup')}
            />
          }
        />

        <Band />

        <Stack style={styles.list}>
          <SectionHeader
            title="카테고리별 예산"
            meta={left >= 0 ? `${wonUnit(left)} 남음` : `${wonUnit(left)} 초과`}
            accent={left >= 0}
            first
          />

          {rows.map((cat) => {
            const limit = categoryBudgets[cat.id] ?? 0;
            const used = spend.get(cat.id) ?? 0;
            const over = limit > 0 && used > limit;

            return (
              <Pressable
                key={cat.id}
                accessibilityRole="button"
                onPress={() => open(cat.id)}
                style={({ pressed }) => (pressed ? styles.pressed : undefined)}
              >
                <Row gap="3xl" py="xl">
                  <CategoryIcon icon={cat.icon} tint={cat.tint} tintSoft={cat.tintSoft} />
                  <Stack gap="sm" style={styles.mid}>
                    <Row between gap="xl">
                      <Text variant="body2" weight="medium" numberOfLines={1} style={styles.mid}>
                        {cat.label}
                      </Text>
                      <NumText
                        variant="body2"
                        weight={limit > 0 ? 'bold' : 'regular'}
                        color={limit > 0 ? 'ink' : 'inkFaint'}
                      >
                        {limit > 0 ? wonUnit(limit) : '미설정'}
                      </NumText>
                    </Row>
                    {limit > 0 ? (
                      <>
                        <ProgressBar
                          value={used / limit}
                          height={4}
                          color={over ? 'negative' : cat.tint}
                        />
                        <NumText variant="label2" color={over ? 'negative' : 'inkMuted'}>
                          {won(used)}원 · {percent(used, limit)}%
                        </NumText>
                      </>
                    ) : null}
                  </Stack>
                </Row>
              </Pressable>
            );
          })}
        </Stack>
      </ScrollView>

      <BottomSheet
        visible={editing != null}
        title={`${editingCat?.label ?? ''} 한 달 예산`}
        onClose={commit}
      >
        <Stack center style={styles.sheetAmount}>
          <AmountText
            value={Number(draft) > 0 ? won(Number(draft)) : '0'}
            size="title1"
            color={Number(draft) > 0 ? 'ink' : 'inkFaint'}
          />
        </Stack>
        <Keypad value={draft} onChange={setDraft} />
        <Button label="확인" onPress={commit} style={styles.sheetCta} />
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
  list: { paddingTop: space.md },
  mid: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
  sheetAmount: { paddingVertical: space['3xl'] },
  sheetCta: { marginTop: space.xl },
});
