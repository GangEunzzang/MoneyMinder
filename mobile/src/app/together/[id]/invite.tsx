import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, Share, StyleSheet } from 'react-native';

import {
  expiryLine,
  GroupGlyph,
  INVITE_HOURS,
  isLive,
  leftLine,
  MAX_MEMBERS,
  RemoteGate,
  useGroupSummary,
  useRemote,
  useSpace,
} from '@/features/together';
import { api, type ServerShareInvite } from '@/shared/lib/api';
import { withParticle } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  Band,
  Button,
  ConfirmDialog,
  DetailRow,
  IconShare,
  ListRow,
  ScreenHeader,
  SettingRow,
  Stack,
  Text,
  TextButton,
  Toast,
} from '@/shared/ui';

const TOAST_MS = 1600;

function inviteLink(token: string): string {
  return Linking.createURL('together/join', { queryParams: { token } });
}

export default function Invite() {
  const { id, created } = useLocalSearchParams<{ id: string; created?: string }>();
  const setSpace = useSpace((s) => s.setSpace);
  const remote = useRemote(id ? `invite:${id}` : null, () => api.sharing.invite(Number(id)), {
    remember: false,
  });

  const done = () => {
    setSpace(id);
    router.dismissTo('/');
  };

  return (
    <>
      <ScreenHeader
        title="초대하기"
        right={created ? <TextButton label="완료" size="small" onPress={done} /> : undefined}
      />
      <RemoteGate remote={remote}>
        {(invite) => <InviteBody id={id} created={created === '1'} first={invite} />}
      </RemoteGate>
    </>
  );
}

function InviteBody({ id, created, first }: { id: string; created: boolean; first: ServerShareInvite }) {
  const c = useColors();
  const group = useGroupSummary(id);
  const [invite, setInvite] = useState<ServerShareInvite | null>(first);
  const [toast, setToast] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), TOAST_MS);

    return () => clearTimeout(t);
  }, [toast]);

  const name = group?.name ?? '';
  const count = group?.memberCount ?? 1;
  const live = invite != null && isLive(invite.expiresAt);
  const full = count >= MAX_MEMBERS;
  const link = invite ? inviteLink(invite.token) : '';
  const send = () => void Share.share({ message: `${name}에 초대해요 ${link}` });
  const copy = () =>
    Clipboard.setStringAsync(link)
      .catch(() => false)
      .then((copied) => setToast(copied ? '초대 링크를 복사했어요' : '링크를 복사하지 못했어요'));
  const renew = () =>
    api.sharing
      .invite(Number(id))
      .then(setInvite)
      .catch(() => setToast('새 링크를 만들지 못했어요'));
  const revoke = () => {
    setConfirming(false);
    if (!invite) return;
    api.sharing
      .revokeInvite(Number(id), invite.inviteId)
      .then(() => setInvite(null))
      .catch(() => setToast('링크를 끊지 못했어요'));
  };

  return (
    <>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack gap="xs" style={styles.head}>
          <Text variant="heading2" weight="bold" color="inkStrong">
            {created ? `${withParticle(name, '을', '를')} 만들었어요` : `${name}에 초대해요`}
          </Text>
          <Text variant="body2Reading" color="inkSoft">
            {live
              ? `링크를 받은 사람은 ${INVITE_HOURS}시간 안에 참여할 수 있어요`
              : '링크를 끊었어요. 새 링크를 만들어야 참여할 수 있어요'}
          </Text>
        </Stack>

        {live && invite ? (
          <ListRow
            boxed
            leading={<GroupGlyph />}
            title={`${name} 초대 링크`}
            subtitle={`${leftLine(invite.expiresAt)} · 여러 명 참여 가능`}
            trailing={<IconShare size={20} color={c.inkMuted} />}
            onPress={send}
          />
        ) : null}

        <Stack style={styles.rows}>
          <DetailRow label="인원" value={`${count} / ${MAX_MEMBERS}명`} />
          <DetailRow
            label="링크 만료"
            value={
              live && invite ? `${expiryLine(invite.expiresAt)} · ${leftLine(invite.expiresAt)}` : '끊김'
            }
            divider
          />
        </Stack>

        <Band thin />

        <Stack style={styles.rows}>
          {live ? (
            <SettingRow label="링크 끊기" danger onPress={() => setConfirming(true)} />
          ) : (
            <SettingRow label="새 링크 만들기" onPress={renew} />
          )}
        </Stack>
      </ScrollView>

      <ActionArea row>
        <Button
          label="링크 복사"
          variant="secondary"
          disabled={!live || full}
          style={styles.half}
          onPress={copy}
        />
        <Button
          label={full ? '자리가 없어요' : '링크 보내기'}
          disabled={!live || full}
          style={styles.half}
          onPress={send}
        />
      </ActionArea>

      {toast ? <Toast message={toast} offset={space['7xl'] + space['4xl']} /> : null}

      <ConfirmDialog
        visible={confirming}
        title="초대 링크를 끊을까요?"
        message={'링크를 받은 사람이 더 이상 참여할 수 없어요\n이미 참여한 멤버는 그대로예요'}
        confirmLabel="끊기"
        onCancel={() => setConfirming(false)}
        onConfirm={revoke}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
  head: { paddingTop: space.md, paddingBottom: space['4xl'] },
  rows: { paddingVertical: space.md },
  half: { flex: 1 },
});
