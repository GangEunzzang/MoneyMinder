import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppState } from '@/entities/app/store';
import { notificationCapture } from '@/features/capture';
import { expenseCategories } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { useLedger } from '@/entities/transaction/store';
import { won } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  AmountSheet,
  AmountText,
  Band,
  Button,
  CategoryIcon,
  Chip,
  FieldButton,
  FormField,
  Keypad,
  ListRow,
  Note,
  SectionHeader,
  SectionMessage,
  Row,
  ScreenHeader,
  Spring,
  Stack,
  Text,
} from '@/shared/ui';

const PRESETS = [500_000, 800_000, 1_000_000, 1_200_000, 1_500_000, 2_000_000];

function daysInThisMonth(): number {
  const now = new Date();

  return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
}

function BudgetEdit() {
  const budget = useLedger((s) => s.budget);
  const setBudget = useLedger((s) => s.setBudget);
  const saved = useLedger((s) => s.categoryBudgets);
  const setCategoryBudget = useLedger((s) => s.setCategoryBudget);
  const categories = expenseCategories(useCategories());
  const [total, setTotal] = useState(budget);
  const [byCat, setByCat] = useState<Record<string, number>>(saved);
  const [editing, setEditing] = useState<string | null>(null);

  const assigned = categories.reduce((sum, cat) => sum + (byCat[cat.id] ?? 0), 0);
  const left = total - assigned;
  const editingCat = categories.find((cat) => cat.id === editing);

  const save = () => {
    if (total <= 0 || left < 0) return;
    setBudget(total);
    for (const cat of categories) {
      const next = byCat[cat.id] ?? 0;
      if (next !== (saved[cat.id] ?? 0)) setCategoryBudget(cat.id, next);
    }
    router.back();
  };

  return (
    <>
      <ScreenHeader title="예산 편집" />
      <ScrollView contentContainerStyle={styles.editContent} showsVerticalScrollIndicator={false}>
        <FormField label="이번 달 전체 예산">
          <FieldButton value={`${won(total)}원`} placeholder="0원" onPress={() => setEditing(TOTAL)} />
        </FormField>
        <Row gap="md" style={styles.presets}>
          {PRESETS.map((value) => (
            <Chip key={value} label={`${value / 10_000}만원`} selected={value === total} onPress={() => setTotal(value)} />
          ))}
        </Row>
        <Text variant="label2" color="inkMuted">
          {`하루 평균 ${won(Math.round(total / daysInThisMonth()))}원 · 오늘 예산과 남은 예산의 기준`}
        </Text>

        <Band thin />

        <SectionHeader first title="카테고리별 배정" meta="선택" />
        {categories.map((cat) => (
          <ListRow
            key={cat.id}
            leading={<CategoryIcon icon={cat.icon} tint={cat.tint} tintSoft={cat.tintSoft} size={36} />}
            title={cat.label}
            value={byCat[cat.id] ? `${won(byCat[cat.id])}원` : '정하지 않음'}
            valueColor={byCat[cat.id] ? 'ink' : 'inkFaint'}
            onPress={() => setEditing(cat.id)}
          />
        ))}
        <SectionMessage
          variant={left < 0 ? 'negative' : 'info'}
          title={`카테고리에 배정한 돈 ${won(assigned)}원`}
          description={
            left < 0
              ? `전체 예산보다 ${won(-left)}원 많아요 · 줄여야 저장할 수 있어요`
              : `배정하지 않은 ${won(left)}원은 다른 카테고리에서도 쓸 수 있어요`
          }
        />
      </ScrollView>

      <ActionArea>
        <Button label="예산 저장" muted={total <= 0 || left < 0} onPress={save} />
      </ActionArea>

      <AmountSheet
        visible={editing != null}
        title={editing === TOTAL ? '이번 달 전체 예산' : `${editingCat?.label ?? ''} 한 달 예산`}
        value={editing === TOTAL ? total : (byCat[editing ?? ''] ?? 0)}
        hint={editing === TOTAL ? undefined : `배정하지 않은 돈 ${won(Math.max(0, left + (byCat[editing ?? ''] ?? 0)))}원`}
        onClose={() => setEditing(null)}
        onConfirm={(n) => {
          if (editing === TOTAL) setTotal(n);
          else if (editing) setByCat((prev) => ({ ...prev, [editing]: n }));
          setEditing(null);
        }}
      />
    </>
  );
}

const TOTAL = '__total__';

export default function BudgetSetup() {
  const onboarded = useAppState((s) => s.onboarded);

  return onboarded ? <BudgetEdit /> : <BudgetOnboarding />;
}

function BudgetOnboarding() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const setBudget = useLedger((s) => s.setBudget);
  const budget = useLedger((s) => s.budget);
  const onboarded = useAppState((s) => s.onboarded);
  const complete = useAppState((s) => s.complete);
  // 온보딩 중이면 기본값에서 시작하고, 설정에서 들어왔으면 지금 예산을 보여준다.
  const [amount, setAmount] = useState(() => String(onboarded ? budget : 1_200_000));

  const parsed = Number(amount);
  const canSave = Number.isSafeInteger(parsed) && parsed > 0;

  const start = () => {
    if (!canSave) return;
    setBudget(parsed);

    // 온보딩의 마지막 단계일 때만 홈으로 넘긴다. 설정에서 들어왔으면 왔던 자리로 돌아간다.
    if (onboarded) {
      router.back();

      return;
    }
    complete();
    router.replace(notificationCapture.supported ? '/capture/android?first=1' : '/capture/shortcut?first=1');
  };

  return (
    <View style={[styles.screen, { backgroundColor: c.bg, paddingTop: onboarded ? 0 : insets.top }]}>
      {onboarded ? (
        <ScreenHeader title="예산 편집" />
      ) : (
        <Stack gap="xs" style={styles.head}>
          <Text variant="heading1" weight="bold" color="inkStrong">
            한 달 예산을 정해볼까요?
          </Text>
          <Text variant="body2" color="inkMuted">
            무지출 미션과 지출 관리의 기준이 돼요
          </Text>
        </Stack>
      )}

      <Stack gap="xs" style={styles.amount}>
        <Text variant="label1" weight="medium" color="inkMuted">
          한 달 예산
        </Text>
        <AmountText
          value={canSave ? won(parsed) : '0'}
          size="title3"
          color={canSave ? 'ink' : 'inkFaint'}
        />
        {canSave ? (
          <Text variant="label2" color="inkMuted">
            하루 평균 {won(Math.round(parsed / daysInThisMonth()))}원까지 쓸 수 있어요
          </Text>
        ) : null}
      </Stack>

      <View style={styles.padded}>
        <Row gap="md" style={styles.presets}>
          {PRESETS.map((value) => (
            <Chip
              key={value}
              label={`${value / 10_000}만원`}
              selected={value === parsed}
              onPress={() => setAmount(String(value))}
            />
          ))}
        </Row>
        <Note>카테고리별 예산은 나중에 설정할 수 있어요</Note>
      </View>

      <Spring />

      <Keypad value={amount} onChange={setAmount} />

      <ActionArea>
        <Button label={onboarded ? '저장하기' : '시작하기'} muted={!canSave} onPress={start} />
      </ActionArea>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  head: { paddingHorizontal: screenPadding, paddingTop: space['5xl'] },
  amount: { paddingVertical: space['5xl'], paddingHorizontal: screenPadding },
  padded: { paddingHorizontal: screenPadding },
  presets: { flexWrap: 'wrap', paddingTop: space.xl, paddingBottom: space.md },
  editContent: { paddingHorizontal: screenPadding, paddingTop: space.xl, paddingBottom: space['5xl'], gap: space.md },
});
