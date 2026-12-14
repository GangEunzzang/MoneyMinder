import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import {
  type GroupHome,
  handover,
  LeaveDialog,
  leaveLines,
  MAX_MEMBERS,
  ME,
  type Member,
  MemberMark,
  ME_SPACE,
  RemoteGate,
  toGroupHome,
  toMember,
  toRole,
  useCategoryResolver,
  useLeavePreview,
  useRemote,
  useShareGroups,
  useSpace,
} from '@/features/together';
import { api, tokenUserId } from '@/shared/lib/api';
import { screenPadding, space } from '@/shared/theme';
import {
  Band,
  ConfirmDialog,
  ListRow,
  ScreenHeader,
  SectionHeader,
  SettingRow,
  Snackbar,
  Stack,
  TextButton,
} from '@/shared/ui';

type Roster = { name: string; admin: boolean; members: Member[]; home: GroupHome };

function joinedLine(m: Member): string {
  const role = m.role === 'admin' ? '관리자' : '멤버';
  if (!m.joinedAt) return role;
  const [, mm, dd] = m.joinedAt.slice(0, 10).split('-').map(Number);

  return `${role} · ${mm}월 ${dd}일 참여`;
}

export default function Members() {
  const { id, leave: leaveParam } = useLocalSearchParams<{ id: string; leave?: string }>();
  const category = useCategoryResolver();
  const remote = useRemote(id ? `members:${id}` : null, async (): Promise<Roster> => {
    const now = new Date();
    const [summary, home] = await Promise.all([
      api.sharing.summary(Number(id)),
      api.sharing.home(Number(id), now.getFullYear(), now.getMonth() + 1),
    ]);
    const myId = tokenUserId();

    return {
      name: summary.name,
      admin: toRole(summary.myRole) === 'admin',
      members: summary.members.map((m) => toMember(m, myId)),
      home: toGroupHome(home, myId, category),
    };
  });
  const admin = remote.data?.admin ?? false;

  return (
    <>
      <ScreenHeader
        title="멤버"
        right={
          admin ? (
            <TextButton label="초대" size="small" onPress={() => router.push(`/together/${id}/invite`)} />
          ) : undefined
        }
      />
      <RemoteGate remote={remote}>
        {(roster) => (
          <RosterView id={id} roster={roster} leaveFirst={leaveParam === '1'} onChanged={remote.reload} />
        )}
      </RemoteGate>
    </>
  );
}

function RosterView({
  id,
  roster,
  leaveFirst,
  onChanged,
}: {
  id: string;
  roster: Roster;
  leaveFirst: boolean;
  onChanged: () => void;
}) {
  const current = useSpace((s) => s.space);
  const setSpace = useSpace((s) => s.setSpace);
  const [target, setTarget] = useState<Member | null>(null);
  const [leaving, setLeaving] = useState(leaveFirst);
  const [failed, setFailed] = useState<string | null>(null);

  const { members, home } = roster;
  const kickPreview = useLeavePreview(Number(id), target ? { userId: Number(target.id), who: target.name } : null);
  const leavePreview = useLeavePreview(Number(id), leaving ? { userId: 'me' } : null);
  const sorted = [...members].sort((a, b) =>
    a.id === ME ? -1 : b.id === ME ? 1 : a.role === b.role ? 0 : a.role === 'admin' ? -1 : 1,
  );

  const kick = (member: Member) => {
    setTarget(null);
    api.sharing
      .kick(Number(id), Number(member.id))
      .then(() => {
        onChanged();
        void useShareGroups.getState().load();
      })
      .catch(() => setFailed(`${member.name}님을 내보내지 못했어요`));
  };

  const leave = () => {
    setLeaving(false);
    api.sharing
      .leave(Number(id))
      .then(() => {
        void useShareGroups.getState().load();
        if (current === id) {
          setSpace(ME_SPACE);
          router.dismissTo('/');
        } else router.dismissTo('/settings');
      })
      .catch(() => setFailed('그룹에서 나가지 못했어요'));
  };

  return (
    <>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack style={styles.group}>
          <SectionHeader
            size="xsmall"
            title={`${roster.name} · ${members.length} / ${MAX_MEMBERS}명`}
            first
          />
          {sorted.map((m) => (
            <ListRow
              key={m.id}
              leading={<MemberMark member={m} members={members} />}
              title={m.id === ME ? `${m.name} (나)` : m.name}
              subtitle={joinedLine(m)}
              trailing={
                roster.admin && m.id !== ME ? (
                  <TextButton label="내보내기" size="small" color="inkMuted" onPress={() => setTarget(m)} />
                ) : undefined
              }
            />
          ))}
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SettingRow label="공유 그룹 나가기" danger onPress={() => setLeaving(true)} />
        </Stack>
      </ScrollView>

      <ConfirmDialog
        visible={target != null && kickPreview.ready}
        title={`${target?.name ?? ''}님을 내보낼까요?`}
        message={leaveLines(
          kickPreview.impact ?? {
            who: target?.name,
            assets: home.assets.filter((a) => a.by === target?.id).length,
          },
        )}
        confirmLabel="내보내기"
        onCancel={() => setTarget(null)}
        onConfirm={() => target && kick(target)}
      />

      <LeaveDialog
        visible={leaving && leavePreview.ready}
        groupName={roster.name}
        impact={
          leavePreview.impact ?? {
            cards: home.cards.length,
            assets: home.assets.filter((a) => a.by === ME).length,
            ...handover(members, ME),
          }
        }
        onCancel={() => setLeaving(false)}
        onConfirm={leave}
      />

      <Snackbar visible={failed != null} heading={failed ?? ''} onDismiss={() => setFailed(null)} />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  group: { paddingTop: space.md, paddingBottom: space.md },
});
