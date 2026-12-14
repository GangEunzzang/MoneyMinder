import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { SEED_CATEGORIES } from '@/entities/category/model';
import {
  categoryUse,
  CategoryUseRows,
  type Entry,
  type GroupBudget,
  manWon,
  RemoteGate,
  toEntry,
  toGroupBudget,
  useCategoryResolver,
  useRemote,
  useShareGroups,
} from '@/features/together';
import { api, tokenUserId } from '@/shared/lib/api';
import { monthKey, won, wonUnit } from '@/shared/lib/format';
import { screenPadding, space } from '@/shared/theme';
import {
  AmountSheet,
  Band,
  EmptyState,
  MonthPager,
  Note,
  ProgressBar,
  ScreenHeader,
  SectionHeader,
  Snackbar,
  Stack,
  Text,
  TextButton,
} from '@/shared/ui';

const DEFAULT_IDS = new Set(SEED_CATEGORIES.map((c) => c.id).filter((id) => id !== 'etc'));

type Month = GroupBudget & { entries: Entry[] };

function headline(budget: number, spent: number, past: boolean, monthNum: number): string {
  if (budget <= 0 || past) return `${monthNum}월 ${won(spent)}원 썼어요`;
  const left = budget - spent;

  return left < 0 ? `${won(-left)}원 넘었어요` : `${won(left)}원 남았어요`;
}

export default function GroupBudgetScreen() {
  const params = useLocalSearchParams<{ id: string; edit?: string }>();
  const id = params.id;
  const category = useCategoryResolver();
  const thisMonth = monthKey(new Date());
  const [ym, setYm] = useState(thisMonth);
  const [editing, setEditing] = useState(params.edit === '1');
  const [failed, setFailed] = useState(false);
  const year = Number(ym.slice(0, 4));
  const monthNum = Number(ym.slice(5));

  // 카테고리는 각자 올린 코드라 서버 집계로는 모두 「그 외」가 된다. 이름으로 내 카테고리에 맞춰 여기서 나눈다.
  const remote = useRemote(id ? `budget:${id}:${ym}` : null, async (): Promise<Month> => {
    const [usage, records] = await Promise.all([
      api.sharing.budget(Number(id), ym),
      api.sharing.records(Number(id), year, monthNum),
    ]);
    const myId = tokenUserId();

    return { ...toGroupBudget(usage), entries: records.map((r) => toEntry(r, myId, category)) };
  });

  const data = remote.data;
  const admin = data?.role === 'admin';
  const past = ym < thisMonth;

  const save = (next: number) => {
    setEditing(false);
    const request =
      next > 0 ? api.sharing.setBudget(Number(id), ym, next) : api.sharing.clearBudget(Number(id), ym);
    request
      .then(() => {
        remote.reload();
        void useShareGroups.getState().load();
      })
      .catch(() => setFailed(true));
  };

  return (
    <>
      <ScreenHeader
        title="그룹 예산"
        center={<MonthPager inline screen="그룹 예산" ym={ym} onChange={setYm} />}
        right={
          admin && !past ? (
            <TextButton
              label={data && data.budget.budget > 0 ? '수정' : '정하기'}
              size="small"
              onPress={() => setEditing(true)}
            />
          ) : undefined
        }
      />
      <RemoteGate remote={remote}>
        {(month) => <Body month={month} past={past} monthNum={monthNum} />}
      </RemoteGate>

      <AmountSheet
        visible={editing && data != null && admin}
        title="한 달 예산"
        value={data?.budget.budget ?? 0}
        hint={`이번 달 공유한 지출 ${wonUnit(data?.budget.spent ?? 0)}`}
        onClose={() => setEditing(false)}
        onConfirm={save}
      />

      <Snackbar visible={failed} heading="예산을 저장하지 못했어요" onDismiss={() => setFailed(false)} />
    </>
  );
}

function Body({ month, past, monthNum }: { month: Month; past: boolean; monthNum: number }) {
  const view = month.budget;
  const admin = month.role === 'admin';
  const rows = categoryUse(month.entries, DEFAULT_IDS);

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Stack gap="xs" style={styles.head}>
        <Text variant="headline2" weight="bold" color={view.over && !past ? 'negative' : 'inkStrong'}>
          {headline(view.budget, view.spent, past, monthNum)}
        </Text>
        <Text variant="label1" color="inkMuted">
          {view.budget > 0
            ? `${manWon(view.budget)} 중 ${view.percent}% 썼어요`
            : admin
              ? '예산을 정하면 남은 돈을 멤버와 같이 봐요'
              : '예산은 관리자가 정해요'}
        </Text>
        {view.budget > 0 ? (
          <Stack style={styles.bar}>
            <ProgressBar value={view.ratio} height={space.sm} color={view.over ? 'negative' : 'brandFill'} />
          </Stack>
        ) : null}
      </Stack>

      <Band />

      <Stack style={styles.group}>
        <SectionHeader title="카테고리별 사용" meta={`${month.expenseCount}건`} first />
        {rows.length === 0 ? (
          <EmptyState
            inline
            title={`${monthNum}월 공유한 지출이 없어요`}
            body="멤버가 공유한 지출이 카테고리별로 모여요"
          />
        ) : (
          <CategoryUseRows rows={rows} />
        )}
      </Stack>

      {month.income > 0 ? (
        <>
          <Band thin />
          <Stack style={styles.group}>
            <SectionHeader title="공유한 수입" meta={wonUnit(month.income)} first />
            <Text variant="label1" color="inkMuted">
              수입은 보이기만 하고 예산에 더하지 않아요
            </Text>
          </Stack>
        </>
      ) : null}

      <Note>직접 만든 카테고리는 「그 외」로 모아요</Note>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  head: { paddingTop: space.xl, paddingBottom: space['4xl'] },
  bar: { paddingTop: space.xl },
  group: { paddingTop: space.md, paddingBottom: space.md },
});
