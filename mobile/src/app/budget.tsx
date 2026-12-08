import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { expenseCategories } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { useLedger } from '@/entities/transaction/store';
import {
  allowanceLine,
  BurnDownChart,
  burnDown,
  categoryBudgetRows,
  dailySpend,
  daysInMonth,
  daysPassed,
  headlineText,
  pace,
  paceLine,
  pastMonthLine,
  rowRight,
  rowSub,
  STATUS_LABEL,
  thisWeekSpend,
  unbudgetedLine,
  urgentCategory,
  urgentText,
  weekLine,
  weeklyBudget,
} from '@/features/budget';
import { dailyAllowance, daysLeftInMonth } from '@/features/report';
import { toDateKey, won } from '@/shared/lib/format';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  AmountText,
  BottomSheet,
  Button,
  CategoryIcon,
  ContentBadge,
  EmptyState,
  Keypad,
  MonthPager,
  NumText,
  PressOverlay,
  Row,
  ScreenHeader,
  Stack,
  Text,
  TextButton,
} from '@/shared/ui';

const TONE = { fast: 'negative', onPlan: 'neutral', slow: 'positive' } as const;

export default function BudgetScreen() {
  const c = useColors();
  const params = useLocalSearchParams<{ ym?: string }>();
  const categories = useCategories();
  const budget = useLedger((s) => s.budget);
  const categoryBudgets = useLedger((s) => s.categoryBudgets);
  const setCategoryBudget = useLedger((s) => s.setCategoryBudget);
  const transactions = useLedger((s) => s.transactions);

  const dayKey = toDateKey(new Date());
  const thisMonth = dayKey.slice(0, 7);
  const [ym, setYm] = useState(
    params.ym && /^\d{4}-\d{2}$/.test(params.ym) && params.ym <= thisMonth ? params.ym : thisMonth,
  );
  const past = ym < thisMonth;

  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [showUnbudgeted, setShowUnbudgeted] = useState(false);

  const cats = expenseCategories(categories);
  const catById = useMemo(() => new Map(cats.map((cat) => [cat.id, cat])), [cats]);

  const view = useMemo(() => {
    const today = new Date(`${dayKey}T00:00:00`);
    const days = daysInMonth(ym);
    const passed = daysPassed(ym, today);
    const daily = dailySpend(transactions, ym);
    const spent = daily.reduce((a, b) => a + b, 0);
    const p = pace(budget, spent, passed, days);
    const { rows, unbudgeted } = categoryBudgetRows(
      cats.map((cat) => cat.id),
      categoryBudgets,
      transactions,
      ym,
    );
    const spentToday = daily[today.getDate() - 1] ?? 0;
    const perDay = past ? null : dailyAllowance({ budget, spent, spentToday, today });
    const daysLeft = daysLeftInMonth(today);

    return {
      days,
      passed,
      spent,
      pace: p,
      points: burnDown(budget, daily, passed),
      rows,
      unbudgeted,
      urgent: urgentCategory(rows),
      perDay,
      daysLeft,
      week: thisWeekSpend(daily, today),
      weekBudget: weeklyBudget(budget, days),
      catPerDay: (limit: number, used: number) =>
        past ? null : Math.max(0, Math.floor((limit - used) / daysLeft / 100) * 100),
    };
  }, [ym, budget, categoryBudgets, transactions, cats, past, dayKey]);

  const editingCat = editing ? catById.get(editing) : null;

  const open = (id: string) => {
    if (past) return;
    setEditing(id);
    setDraft(String(categoryBudgets[id] ?? ''));
  };

  const commit = () => {
    if (editing) setCategoryBudget(editing, Number(draft) || 0);
    setEditing(null);
  };

  const header = (
    <ScreenHeader
      title="예산"
      center={<MonthPager inline screen="예산" ym={ym} onChange={setYm} />}
      right={
        past ? undefined : (
          <TextButton label="편집" size="small" onPress={() => router.push('/budget-setup')} />
        )
      }
    />
  );

  if (budget <= 0) {
    return (
      <>
        {header}
        <EmptyState
          title="예산이 없어요"
          body="한 달 예산을 정하면 남은 돈과 쓰는 속도를 보여 줘요."
          actionLabel="예산 정하기"
          onAction={() => router.push('/budget-setup')}
        />
      </>
    );
  }

  const overall = !past && budget - view.spent < 0;
  const urgentCat = view.urgent ? catById.get(view.urgent.id) : null;

  return (
    <>
      {header}
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack gap="xs">
          <Row gap="md" style={styles.wrap}>
            <Text variant="headline2" weight="bold" color={overall ? 'negative' : 'inkStrong'}>
              {headlineText(budget, view.spent, past ? Number(ym.slice(5)) : undefined)}
            </Text>
            {!past && !overall ? (
              <ContentBadge label={STATUS_LABEL[view.pace.status]} tone={TONE[view.pace.status]} />
            ) : null}
          </Row>
          <Text
            variant="label1"
            color={
              past
                ? 'inkMuted'
                : view.pace.status === 'fast'
                  ? 'negative'
                  : view.pace.status === 'slow'
                    ? 'positive'
                    : 'inkMuted'
            }
          >
            {past ? pastMonthLine(budget, view.spent) : paceLine(view.pace, view.passed, false)}
          </Text>
        </Stack>

        <View style={styles.chart}>
          <BurnDownChart
            budget={budget}
            points={view.points}
            days={view.days}
            today={past ? null : view.passed}
            month={Number(ym.slice(5))}
          />
        </View>

        {past ? (
          <Text variant="label2" color="inkMuted">
            지난 달은 보기만 할 수 있어요 · 지금 예산으로 계산해요
          </Text>
        ) : (
          <Stack gap="xs">
            <NumText variant="label1" color="ink">
              {allowanceLine(view.perDay ?? 0, view.daysLeft)}
            </NumText>
            <NumText variant="label2" color="inkMuted">
              {weekLine(view.week, view.weekBudget)}
            </NumText>
          </Stack>
        )}

        {view.urgent && urgentCat && !past ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${urgentText(urgentCat.label, view.urgent)}. 예산 바꾸기`}
            onPress={() => open(view.urgent!.id)}
            style={[styles.pill, { backgroundColor: c.fill }]}
          >
            {({ pressed }) => (
              <>
                <CategoryIcon
                  icon={urgentCat.icon}
                  tint={urgentCat.tint}
                  tintSoft={urgentCat.tintSoft}
                  size={24}
                />
                <Text
                  variant="label1"
                  weight="medium"
                  color={view.urgent!.over ? 'negative' : 'ink'}
                >
                  {urgentText(urgentCat.label, view.urgent!)}
                </Text>
                <Text variant="label1" color="inkMuted">
                  · 예산 바꾸기 ›
                </Text>
                <PressOverlay pressed={pressed} radius={radius.pill} />
              </>
            )}
          </Pressable>
        ) : null}

        <View style={[styles.card, { backgroundColor: c.fillSoft }]}>
          {view.rows.map((row, i) => {
            const cat = catById.get(row.id);
            if (!cat) return null;
            const right = rowRight(row);

            return (
              <Pressable
                key={row.id}
                disabled={past}
                accessibilityRole={past ? undefined : 'button'}
                accessibilityLabel={`${cat.label}, ${right.main}, ${right.sub}`}
                onPress={() => open(row.id)}
                style={
                  i > 0 ? [styles.row, styles.divided, { borderTopColor: c.line }] : styles.row
                }
              >
                {({ pressed }) => (
                  <>
                    <Row gap="xl">
                      <CategoryIcon icon={cat.icon} tint={cat.tint} tintSoft={cat.tintSoft} />
                      <Stack gap="xxs" style={styles.mid}>
                        <Text variant="body2" weight="medium" numberOfLines={1}>
                          {cat.label}
                        </Text>
                        <NumText variant="label2" color={row.over ? 'negative' : 'inkMuted'}>
                          {rowSub(
                            row,
                            view.catPerDay(row.limit, row.used),
                            past ? Number(ym.slice(5)) : undefined,
                          )}
                        </NumText>
                      </Stack>
                      <Stack gap="xxs" style={styles.right}>
                        <NumText
                          variant="body2"
                          weight="bold"
                          color={row.over ? 'negative' : 'ink'}
                        >
                          {right.main}
                        </NumText>
                        <NumText variant="label2" color="inkMuted">
                          {right.sub}
                        </NumText>
                      </Stack>
                    </Row>
                    <PressOverlay pressed={pressed} />
                  </>
                )}
              </Pressable>
            );
          })}

          {view.unbudgeted.length > 0 ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: showUnbudgeted }}
                onPress={() => setShowUnbudgeted((v) => !v)}
                style={
                  view.rows.length > 0
                    ? [styles.row, styles.divided, { borderTopColor: c.line }]
                    : styles.row
                }
              >
                <Row between>
                  <Text variant="label1" color="inkMuted">
                    {unbudgetedLine(view.unbudgeted.length)}
                  </Text>
                  <Text variant="label1" color="inkMuted">
                    {showUnbudgeted ? '접기' : '펼치기'}
                  </Text>
                </Row>
              </Pressable>
              {showUnbudgeted
                ? view.unbudgeted.map((id) => {
                    const cat = catById.get(id);
                    if (!cat) return null;

                    return (
                      <Pressable
                        key={id}
                        disabled={past}
                        accessibilityRole={past ? undefined : 'button'}
                        accessibilityLabel={`${cat.label}, 예산 없음`}
                        onPress={() => open(id)}
                        style={[styles.row, styles.divided, { borderTopColor: c.line }]}
                      >
                        <Row gap="xl">
                          <CategoryIcon icon={cat.icon} tint={cat.tint} tintSoft={cat.tintSoft} />
                          <Text variant="body2" weight="medium" style={styles.mid}>
                            {cat.label}
                          </Text>
                          <Text variant="label1" color="inkMuted">
                            {past ? '예산 없음' : '예산 정하기'}
                          </Text>
                        </Row>
                      </Pressable>
                    );
                  })
                : null}
            </>
          ) : null}
        </View>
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
  content: {
    paddingHorizontal: screenPadding,
    paddingTop: space.xl,
    paddingBottom: space['5xl'],
    gap: space['3xl'],
  },
  wrap: { flexWrap: 'wrap' },
  chart: { paddingTop: space.md },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.sm,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  card: {
    borderRadius: radius.card,
    paddingHorizontal: space.xl,
    overflow: 'hidden',
  },
  row: { paddingVertical: space.xl },
  divided: { borderTopWidth: StyleSheet.hairlineWidth },
  mid: { flex: 1, minWidth: 0 },
  right: { alignItems: 'flex-end' },
  sheetAmount: { paddingVertical: space['3xl'] },
  sheetCta: { marginTop: space.xl },
});
