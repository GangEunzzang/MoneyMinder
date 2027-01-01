import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, ScrollView, StyleSheet } from 'react-native';

import { useAppState } from '@/entities/app/store';
import { useMissions } from '@/entities/mission/store';
import { useSession } from '@/entities/session/store';
import { type LoginOption, PROVIDER_NAME, signOutAccount } from '@/features/auth';
import { LEGAL_DOCUMENTS } from '@/features/legal';
import { hourLabel } from '@/features/mission';
import { useInbox } from '@/features/notification';
import { clearLocalRecords, flushLocalRecords, foreignCount } from '@/features/sync';
import { openLegal } from '@/shared/lib/legal';
import { ACCENTS, screenPadding, space } from '@/shared/theme';
import {
  Band,
  ConfirmDialog,
  ScreenHeader,
  SectionHeader,
  SettingRow,
  Stack,
} from '@/shared/ui';

const VERSION = Constants.expoConfig?.version ?? '';
const SCHEME_LABEL = { system: '기기 설정', light: '라이트', dark: '다크' } as const;
const SOLAR_LICENSE_URL = 'https://creativecommons.org/licenses/by/4.0/';

export default function PreferencesScreen() {
  const remind = useAppState((s) => s.notify.noSpendRemind);
  const remindHour = useMissions((s) => s.remindHour);
  const accent = useAppState((s) => s.accent);
  const scheme = useAppState((s) => s.scheme);
  const nickname = useAppState((s) => s.nickname);
  const account = useSession((s) => s.account);
  const [leaving, setLeaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [stuck, setStuck] = useState(0);
  const [foreign, setForeign] = useState(0);

  // 로그아웃한 기기는 게스트로 내려가지 않는다. 남은 기록이 다음 계정으로 올라가지 않게 비우고 로그인으로 보낸다.
  // 비우기 전에 이 폰에만 있는 기록을 계정에 올린다. 못 올린 것이 있으면 버려도 되는지 묻는다.
  const signOut = async () => {
    if (signingOut) return;

    setLeaving(false);
    setStuck(0);
    setSigningOut(true);

    const left = await flushLocalRecords();

    if (left > 0) {
      const waiting = foreignCount();

      setSigningOut(false);
      if (left > waiting) setStuck(left - waiting);
      else setForeign(waiting);

      return;
    }

    await finishSignOut();
  };

  const finishSignOut = async () => {
    setStuck(0);
    setSigningOut(true);
    await signOutAccount();
    clearLocalRecords();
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
          <SectionHeader size="xsmall" title="자주 쓰는 설정" first />
          <SettingRow
            label="알림 설정"
            value={remind ? `리마인더 ${hourLabel(remindHour)}` : '리마인더 꺼짐'}
            onPress={() => router.push('/notifications')}
          />
          <SettingRow
            label="테마"
            value={`${ACCENTS.find((a) => a.id === accent)?.label ?? ''} · ${SCHEME_LABEL[scheme]}`}
            onPress={() => router.push('/theme')}
          />
          <SettingRow label="프로필" value={nickname} onPress={() => router.push('/profile')} />
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="계정과 기록" first />
          {account.kind === 'social' ? (
            <SettingRow
              label="로그아웃"
              value={signingOut ? '기록 올리는 중' : `${PROVIDER_NAME[account.provider as LoginOption]} 계정`}
              onPress={() => setLeaving(true)}
            />
          ) : (
            <SettingRow label="계정 연결" value="기기를 바꿔도 이어 쓰기" onPress={() => router.push('/login')} />
          )}
          <SettingRow label="데이터 관리" value="내보내기 · 탈퇴" onPress={() => router.push('/data')} />
          <SettingRow label="약관과 정책" onPress={() => openLegal(LEGAL_DOCUMENTS[0].slug)} />
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="앱 정보" first />
          <SettingRow label="버전" value={VERSION} />
          <SettingRow
            label="아이콘 라이선스"
            value="Solar · CC BY 4.0"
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
        title={`기록 ${stuck}건을 계정에 다 올리지 못했어요`}
        message={'지금 로그아웃하면 이 기록이나 공유가 사라져요.\n남기려면 닫고 나중에 다시 로그아웃해 주세요.'}
        cancelLabel="닫기"
        confirmLabel="로그아웃"
        onCancel={() => setStuck(0)}
        onConfirm={finishSignOut}
      />

      <ConfirmDialog
        visible={foreign > 0}
        title={`원화 금액을 적을 결제가 ${foreign}건 있어요`}
        message={'이 결제는 로그아웃하면 사라져요.\n확인함에서 금액을 적거나 지워 주세요.'}
        cancelLabel="닫기"
        confirmLabel="확인함 보기"
        tone="primary"
        onCancel={() => setForeign(0)}
        onConfirm={() => {
          setForeign(0);
          router.push('/capture/inbox');
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['7xl'] },
  group: { paddingTop: space.md, paddingBottom: space.md },
});
