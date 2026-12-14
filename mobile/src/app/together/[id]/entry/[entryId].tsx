import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import {
  type Entry,
  ME,
  RemoteGate,
  toEntry,
  useCategoryResolver,
  useGroupSummary,
  useRemote,
} from '@/features/together';
import { api, tokenUserId } from '@/shared/lib/api';
import { dateFull, signedWon } from '@/shared/lib/format';
import { screenPadding, space } from '@/shared/theme';
import {
  Band,
  CategoryIcon,
  DetailRow,
  EmptyState,
  Note,
  NumText,
  ScreenHeader,
  Stack,
  Text,
} from '@/shared/ui';

export default function GroupEntryDetail() {
  const { id, entryId, ym } = useLocalSearchParams<{ id: string; entryId: string; ym?: string }>();
  const category = useCategoryResolver();
  const month = ym && /^\d{4}-\d{2}$/.test(ym) ? ym : null;
  const remote = useRemote(month ? `entry:${id}:${month}:${entryId}` : null, async () => {
    const records = await api.sharing.records(
      Number(id),
      Number(month!.slice(0, 4)),
      Number(month!.slice(5)),
    );
    const found = records.find((r) => String(r.accountId) === entryId);

    return { entry: found ? toEntry(found, tokenUserId(), category) : null };
  });

  return (
    <>
      <ScreenHeader title={remote.data?.entry?.type === 'income' ? '공유한 수입' : '공유한 지출'} />
      <RemoteGate remote={remote}>
        {({ entry }) =>
          entry ? (
            <Detail groupId={id} entry={entry} />
          ) : (
            <EmptyState title="공유가 꺼진 기록이에요" body="공유한 사람이 기록을 지웠거나 공유를 껐어요" />
          )
        }
      </RemoteGate>
    </>
  );
}

function Detail({ groupId, entry }: { groupId: string; entry: Entry }) {
  const categories = useCategories();
  const group = useGroupSummary(groupId);

  const cat = findCategory(categories, entry.categoryId);
  const label = entry.custom?.label ?? cat.label;
  const income = entry.type === 'income';
  const who = entry.by === ME ? '나' : entry.byName;

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Stack center gap="md" style={styles.head}>
        <CategoryIcon
          icon={entry.custom?.icon ?? cat.icon}
          tint={entry.custom ? 'smoke' : cat.tint}
          tintSoft={entry.custom ? 'surface2' : cat.tintSoft}
        />
        <Stack gap="xxs" style={styles.headText}>
          <Text variant="body2" weight="medium" numberOfLines={1} style={styles.centered}>
            {entry.merchant || label}
          </Text>
          <NumText
            variant="heading1"
            weight="bold"
            color={income ? 'positive' : 'inkStrong'}
            numberOfLines={1}
            style={styles.centered}
          >
            {signedWon(income ? entry.amount : -entry.amount)}원
          </NumText>
        </Stack>
        <Text variant="label2" color="inkMuted">
          {dateFull(entry.date)}
        </Text>
      </Stack>

      <Band />

      <Stack style={styles.rows}>
        <DetailRow label="카테고리" value={label} />
        <DetailRow label="공유한 사람" value={who} divider />
        <DetailRow label="공유 그룹" value={group?.name ?? ''} divider />
      </Stack>

      <Note>{`${who} 가계부의 기록이에요 · ${who}만 고치거나 지울 수 있어요\n메모 · 결제수단은 보이지 않아요`}</Note>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  head: { paddingTop: space.md, paddingBottom: space['4xl'] },
  headText: { alignSelf: 'stretch' },
  centered: { textAlign: 'center' },
  rows: { paddingVertical: space.md },
});
