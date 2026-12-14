import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import {
  GroupGlyph,
  groupSubtitle,
  type GroupSummary,
  MAX_MEMBERS,
  RemoteGate,
  useRemote,
  useShareGroups,
} from '@/features/together';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  EmptyState,
  IconChevronRight,
  ListRow,
  ScreenHeader,
  SectionHeader,
  SettingRow,
  Stack,
} from '@/shared/ui';

function GroupRow({ group }: { group: GroupSummary }) {
  const c = useColors();

  return (
    <ListRow
      leading={<GroupGlyph />}
      title={group.name}
      subtitle={groupSubtitle(group)}
      trailing={<IconChevronRight size={16} color={c.inkFaint} />}
      onPress={() => router.push(`/together/${group.id}`)}
    />
  );
}

export default function GroupList() {
  const remote = useRemote('share-groups', async () => {
    await useShareGroups.getState().load();

    return useShareGroups.getState().groups ?? Promise.reject(new Error('목록을 읽지 못했어요'));
  });

  return (
    <>
      <ScreenHeader title="공유 그룹" />
      <RemoteGate remote={remote}>{(groups) => <Groups groups={groups} />}</RemoteGate>
    </>
  );
}

function Groups({ groups }: { groups: GroupSummary[] }) {
  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {groups.length === 0 ? (
        <EmptyState
          inline
          title="참여한 공유 그룹이 없어요"
          body={`그룹을 만들고 초대하면\n최대 ${MAX_MEMBERS}명이 기록을 공유해요`}
          actionLabel="공유 그룹 만들기"
          onAction={() => router.push('/together/new')}
        />
      ) : (
        <Stack style={styles.group}>
          <SectionHeader title="내 공유 그룹" meta={`${groups.length}개`} first />
          {groups.map((g) => (
            <GroupRow key={g.id} group={g} />
          ))}
        </Stack>
      )}

      <Band thin />

      <Stack style={styles.group}>
        <SettingRow label="공유 그룹 만들기" onPress={() => router.push('/together/new')} />
        <SettingRow label="초대 링크로 참여" onPress={() => router.push('/together/join')} />
      </Stack>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  group: { paddingTop: space.md, paddingBottom: space.md },
});
