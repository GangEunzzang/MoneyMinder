import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, ScrollView, StyleSheet } from 'react-native';

import { useAppState } from '@/entities/app/store';
import { useSession } from '@/entities/session/store';
import { type LoginOption, PROVIDER_NAME, signOutAccount } from '@/features/auth';
import { LEGAL_DOCUMENTS } from '@/features/legal';
import { useInvest } from '@/features/invest';
import { useInbox } from '@/features/notification';
import { clearLocalRecords, flushLocalRecords } from '@/features/sync';
import { openLegal } from '@/shared/lib/legal';
import { ACCENTS, screenPadding, space } from '@/shared/theme';
import {
  Band,
  ConfirmDialog,
  ScreenHeader,
  SectionHeader,
  SettingRow,
  Stack,
  Toggle,
} from '@/shared/ui';

const SOLAR_LICENSE_URL = 'https://creativecommons.org/licenses/by/4.0/';

export default function PreferencesScreen() {
  const remind = useAppState((s) => s.notify.noSpendRemind);
  const setNotify = useAppState((s) => s.setNotify);
  const accent = useAppState((s) => s.accent);
  const account = useSession((s) => s.account);
  const [leaving, setLeaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [stuck, setStuck] = useState(0);

  // 로그아웃한 기기는 게스트로 내려가지 않는다. 남은 기록이 다음 계정으로 올라가지 않게 비우고 로그인으로 보낸다.
  // 비우기 전에 이 폰에만 있는 기록을 계정에 올린다. 못 올리면 로그인한 채로 둔다.
  const signOut = async () => {
    if (signingOut) return;

    setLeaving(false);
    setStuck(0);
    setSigningOut(true);

    const left = await flushLocalRecords();

    if (left > 0) {
      setSigningOut(false);
      setStuck(left);

      return;
    }

    await signOutAccount();
    clearLocalRecords();
    useInvest.setState(useInvest.getInitialState(), true);
    useInbox.setState(useInbox.getInitialState(), true);
    useSession.getState().setAccount({ kind: 'signedOut', provider: account.provider });
    setSigningOut(false);
    router.replace('/login');
  };


  return (
    <>
      <ScreenHeader title="설정" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="알림" first />
          <SettingRow
            label="무지출 리마인더"
            trailing={<Toggle on={remind} onChange={(on) => setNotify('noSpendRemind', on)} />}
          />
          <SettingRow label="알림 설정" onPress={() => router.push('/notifications')} />
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="화면" first />
          <SettingRow
            label="테마 색"
            value={ACCENTS.find((a) => a.id === accent)?.label}
            onPress={() => router.push('/theme')}
          />
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="계정" first />
          <SettingRow
            label="데이터 관리"
            value="내보내기 · 탈퇴"
            onPress={() => router.push('/data')}
          />
          {account.kind === 'social' ? (
            <SettingRow
              label="로그아웃"
              value={signingOut ? '기록 올리는 중' : PROVIDER_NAME[account.provider as LoginOption]}
              onPress={() => setLeaving(true)}
            />
          ) : null}
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="약관 및 정책" first />
          {LEGAL_DOCUMENTS.map((doc) => (
            <SettingRow
              key={doc.slug}
              label={doc.title}
              onPress={() => openLegal(doc.slug)}
            />
          ))}
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="정보" first />
          <SettingRow
            label="아이콘"
            value="Solar · 480 Design · CC BY 4.0"
            onPress={() => Linking.openURL(SOLAR_LICENSE_URL).catch(() => {})}
          />
        </Stack>
      </ScrollView>

      <ConfirmDialog
        visible={leaving}
        title="로그아웃할까요?"
        message={'이 폰의 기록을 지워요.\n계정의 기록은 그대로 남아요.'}
        cancelLabel="취소"
        confirmLabel="로그아웃"
        tone="primary"
        onCancel={() => setLeaving(false)}
        onConfirm={signOut}
      />

      <ConfirmDialog
        visible={stuck > 0}
        title={`기록 ${stuck}건을 계정에 올리지 못했어요`}
        message={'이 기록은 로그아웃하면 사라져요.\n인터넷 연결을 확인하고 다시 시도해 주세요.'}
        cancelLabel="닫기"
        confirmLabel="다시 시도"
        tone="primary"
        onCancel={() => setStuck(0)}
        onConfirm={signOut}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['7xl'] },
  group: { paddingTop: space.md, paddingBottom: space.md },
});
