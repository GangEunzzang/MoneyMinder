import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { type Category, expenseCategories, incomeCategories } from '@/entities/category/model';
import { useCategories, useCategoryStore } from '@/entities/category/store';
import { filterMonth, monthKey, sumByCategory } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { wonUnit } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  Button,
  CategoryIcon,
  ConfirmDialog,
  IconChevronRight,
  ListRow,
  ScreenHeader,
  Segmented,
  Stack,
} from '@/shared/ui';

export default function CategoryManage() {
  const c = useColors();
  const categories = useCategories();
  const remove = useCategoryStore((s) => s.remove);
  const transactions = useLedger((s) => s.transactions);
  const [removing, setRemoving] = useState<Category | null>(null);
  const [tab, setTab] = useState<'expense' | 'income'>('expense');

  const spend = useMemo(
    () => sumByCategory(filterMonth(transactions, monthKey(new Date()))),
    [transactions],
  );

  const used = removing ? transactions.filter((t) => t.categoryId === removing.id).length : 0;
  const expense = expenseCategories(categories);
  const income = incomeCategories(categories);

  const renderRow = (cat: Category) => (
    <ListRow
      key={cat.id}
      leading={<CategoryIcon icon={cat.icon} tint={cat.tint} tintSoft={cat.tintSoft} />}
      title={cat.label}
      subtitle={spend.get(cat.id) ? wonUnit(spend.get(cat.id)!) : '이번 달 사용 없음'}
      trailing={<IconChevronRight size={16} color={c.inkFaint} />}
      onPress={() => router.push(`/categories/${cat.id}`)}
    />
  );

  return (
    <>
      <ScreenHeader title="카테고리 관리" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack style={styles.tabs}>
          <Segmented
            items={[
              { value: 'expense', label: `지출 ${expense.length}` },
              { value: 'income', label: `수입 ${income.length}` },
            ]}
            value={tab}
            onChange={setTab}
          />
        </Stack>
        <Stack style={styles.group}>{(tab === 'expense' ? expense : income).map(renderRow)}</Stack>
      </ScrollView>

      <ActionArea>
        <Button
          label="카테고리 추가"
          variant="secondary"
          onPress={() => router.push(tab === 'income' ? '/categories/new?income=1' : '/categories/new')}
        />
      </ActionArea>

      <ConfirmDialog
        visible={removing != null}
        title={`${removing?.label ?? ''}을 지울까요?`}
        message={
          used > 0
            ? `기록한 ${used}건은 그대로 남아요.\n분류만 "기타"로 바뀌어요`
            : '이 카테고리로 기록한 내역은 없어요'
        }
        confirmLabel="삭제"
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) remove(removing.id);
          setRemoving(null);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
  group: { paddingBottom: space.md },
  tabs: { paddingTop: space.md, paddingBottom: space.md },
});
