import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { useSession } from '@/entities/session/store';
import {
  GroupGlyph,
  INVITE_HOURS,
  inviteLine,
  inviteToken,
  isLive,
  RemoteGate,
  useRemote,
  useShareGroups,
  useSpace,
} from '@/features/together';
import { api, type ServerShareInvitePreview } from '@/shared/lib/api';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  Band,
  Button,
  EmptyState,
  FormField,
  KeyboardFrame,
  IconCheck,
  IconClose,
  ListRow,
  ScreenHeader,
  SectionHeader,
  SectionMessage,
  Snackbar,
  Stack,
  Text,
  TextButton,
  TextField,
} from '@/shared/ui';

const SHOWN = [
  '내가 공유한 기록의 금액 · 날짜 · 카테고리 · 가맹점',
  '공유한 사람(내 닉네임)',
  '공유한 자산의 금액',
];

const HIDDEN = ['공유하지 않은 기록', '메모 · 결제수단 이름', '내 예산 · 공유하지 않은 자산'];

export default function JoinGroup() {
  const { token = '' } = useLocalSearchParams<{ token?: string }>();

  // 떠 있는 화면에 새 링크가 오면 처음부터 다시 그린다.
  return <Join key={token} linked={token} />;
}

function Join({ linked }: { linked: string }) {
  const [token, setToken] = useState(linked);

  if (!token) return <PasteLink onToken={setToken} />;

  return <Preview token={token} />;
}

function PasteLink({ onToken }: { onToken: (token: string) => void }) {
  const [text, setText] = useState('');
  const token = inviteToken(text);

  return (
    <KeyboardFrame>
      <ScreenHeader title="초대" />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Stack style={styles.paste}>
          <FormField label="초대 링크">
            <TextField
              value={text}
              onChangeText={setText}
              placeholder="받은 링크를 붙여 넣어요"
              accessibilityLabel="초대 링크"
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={() => token && onToken(token)}
            />
          </FormField>
        </Stack>
      </ScrollView>
      <ActionArea>
        <Button label="확인" muted={!token} onPress={() => token && onToken(token)} />
      </ActionArea>
    </KeyboardFrame>
  );
}

function Expired() {
  return (
    <EmptyState
      title="만료된 초대 링크예요"
      body={`초대 링크는 ${INVITE_HOURS}시간 동안 쓸 수 있어요\n초대한 사람에게 새 링크를 받아 주세요`}
    />
  );
}

function Preview({ token }: { token: string }) {
  const remote = useRemote(`invite-preview:${token}`, () => api.sharing.previewInvite(token));

  return (
    <>
      <ScreenHeader title="초대" />
      {remote.status === 'missing' ? (
        <Expired />
      ) : (
        <RemoteGate remote={remote}>
          {(preview) =>
            isLive(preview.expiresAt) ? <Invitation token={token} preview={preview} /> : <Expired />
          }
        </RemoteGate>
      )}
    </>
  );
}

function Invitation({ token, preview }: { token: string; preview: ServerShareInvitePreview }) {
  const c = useColors();
  const guest = useSession((s) => s.account.kind !== 'social');
  const setSpace = useSpace((s) => s.setSpace);
  const [joining, setJoining] = useState(false);
  const [failed, setFailed] = useState(false);

  const open = (groupId: number) => {
    setSpace(String(groupId));
    router.dismissTo('/');
  };

  const join = () => {
    if (preview.alreadyMember) return open(preview.groupId);
    if (joining) return undefined;
    setJoining(true);
    api.sharing
      .acceptInvite(token)
      .then(async (group) => {
        await useShareGroups.getState().load();
        open(group.groupId);
      })
      .catch(() => {
        setJoining(false);
        setFailed(true);
      });

    return undefined;
  };

  return (
    <>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack center gap="xl" style={styles.head}>
          <GroupGlyph size={56} />
          <Stack center gap="xs">
            <Text variant="heading2" weight="bold" color="inkStrong" style={styles.centered}>
              {`${preview.groupName}에 초대받았어요`}
            </Text>
            <Text variant="label1" color="inkMuted" style={styles.centered}>
              {inviteLine(preview)}
            </Text>
          </Stack>
        </Stack>

        {guest && !preview.alreadyMember ? (
          <Stack gap="md" style={styles.guest}>
            <SectionMessage
              variant="cautionary"
              title="로그인하면 기록을 잃지 않아요"
              description={'게스트 계정은 앱 삭제 · 폰 교체 때 사라져요\n그때 내가 공유한 지출도 함께 빠져요'}
            />
            <TextButton label="로그인하고 참여하기" onPress={() => router.push('/login')} />
          </Stack>
        ) : null}

        <Band />

        <SectionHeader title="멤버에게 보여요" first />
        {SHOWN.map((line) => (
          <ListRow key={line} leading={<IconCheck size={20} color={c.brand} />} title={line} />
        ))}

        <SectionHeader title="안 보여요" />
        {HIDDEN.map((line) => (
          <ListRow key={line} leading={<IconClose size={20} color={c.inkMuted} />} title={line} />
        ))}
      </ScrollView>

      <ActionArea>
        <Button
          label={preview.alreadyMember ? '공유 그룹 열기' : preview.full ? '자리가 없어요' : '참여하기'}
          disabled={!preview.alreadyMember && preview.full}
          muted={joining}
          onPress={join}
        />
      </ActionArea>

      <Snackbar
        visible={failed}
        heading="참여하지 못했어요"
        description="링크가 끊겼거나 자리가 찼을 수 있어요"
        onDismiss={() => setFailed(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
  head: { paddingTop: space.xl, paddingBottom: space['4xl'] },
  centered: { textAlign: 'center' },
  guest: { paddingBottom: space['3xl'], alignItems: 'stretch' },
  paste: { paddingTop: space.xl },
});
