import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppState } from '@/entities/app/store';
import { useSession } from '@/entities/session/store';
import {
  adoptAccountRecords,
  conflictCopy,
  continueWithoutLogin,
  guestChoice,
  type LoginOption,
  noticeFor,
  PROVIDER_NAME,
  ProviderArea,
  signedInFlash,
  signInWith,
  type SignInResult,
  stayGuest,
  useLoginOptions,
} from '@/features/auth';
import { clearLocalRecords } from '@/features/sync';
import { openLegal } from '@/shared/lib/legal';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  ConfirmDialog,
  IconBadge,
  IconChevronRight,
  IconPerson,
  IconWallet,
  ListRow,
  ScreenHeader,
  SectionMessage,
  Snackbar,
  Stack,
  Text,
} from '@/shared/ui';

type Conflict = Extract<SignInResult, { kind: 'conflict' }>;

export default function Login() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const onboarded = useAppState((s) => s.onboarded);
  const account = useSession((s) => s.account.kind);
  const providers = useLoginOptions();

  const [busy, setBusy] = useState<LoginOption | null>(null);
  const [via, setVia] = useState<LoginOption | null>(null);
  const [notice, setNotice] = useState<{ heading: string; description: string } | null>(null);
  const [conflict, setConflict] = useState<Conflict | null>(null);

  const guest = guestChoice(onboarded, account);
  // 앱 안(전체 탭)에서 들어온 로그인은 돌아갈 곳이 있다. 처음 시작하는 흐름에는 뒤로 갈 곳이 없다.
  const inApp = guest?.action === 'close';
  const conflictText = conflict ? conflictCopy(conflict.accountRecords, conflict.phoneRecords) : null;

  const enter = (flash?: string) => {
    const session = useSession.getState();

    if (flash) session.setFlash(flash);
    // 다시 맞추기 전까지 예전 상태가 남아 있으면 로그인 화면으로 되돌려 보낸다.
    session.setAccount({ kind: 'unknown' });
    session.resync();
    router.replace(onboarded ? '/' : '/budget-setup');
  };

  const start = async (provider: LoginOption) => {
    if (busy) return;

    setNotice(null);
    setBusy(provider);

    const result = await signInWith(provider);

    setBusy(null);

    if (result.kind === 'signedIn') enter(signedInFlash(PROVIDER_NAME[provider], result.link === 'LINKED'));
    else if (result.kind === 'conflict') {
      setVia(provider);
      setConflict(result);
    } else setNotice(noticeFor(result));
  };

  const takeAccount = async () => {
    if (!conflict) return;

    const { pending } = conflict;

    setConflict(null);
    await adoptAccountRecords(pending);
    clearLocalRecords();
    enter(via ? signedInFlash(PROVIDER_NAME[via], false) : undefined);
  };

  const keepPhone = () => {
    if (conflict) stayGuest(conflict.pending).catch(() => undefined);

    setConflict(null);
  };

  const withoutLogin = async () => {
    if (!guest || busy) return;

    if (guest.action === 'close') return router.canGoBack() ? router.back() : router.replace('/');
    if (guest.action === 'startOver') {
      await continueWithoutLogin();

      return enter();
    }

    router.replace('/budget-setup');
  };

  return (
    <View style={[styles.screen, { paddingTop: inApp ? 0 : insets.top }]}>
      {inApp ? <ScreenHeader title="" /> : null}
      <ScrollView
        contentContainerStyle={styles.scroll}
        bounces={false}
        accessibilityElementsHidden={conflict != null}
        importantForAccessibility={conflict ? 'no-hide-descendants' : 'auto'}
      >
        <Stack gap="3xl" style={styles.brand}>
          <IconBadge tone="brandFill" size={56} round="2xl">
            <IconWallet size={28} color={c.onColor} />
          </IconBadge>
          <Stack gap="md">
            <Text variant="title3" weight="bold" color="inkStrong">
              오늘 쓴 돈,{'\n'}한 번에 정리해요
            </Text>
            <Text variant="body2" color="inkMuted">
              {'계정을 연결하면 기기를 바꿔도\n기록을 다시 불러올 수 있어요'}
            </Text>
          </Stack>
        </Stack>

        <ActionArea>
          {account === 'expired' ? (
            <SectionMessage title="로그인이 풀렸어요" description={'기록은 계정에 그대로 있어요.\n다시 로그인해 주세요.'} />
          ) : null}

          <Stack gap="md">
            {account === 'expired' ? null : (
              <Text variant="caption1" color="inkMuted" style={styles.center}>
                간편 로그인
              </Text>
            )}
            <ProviderArea providers={providers} layout="icons" busy={busy} onPress={start} />
          </Stack>

          {guest ? (
            <ListRow
              boxed
              leading={
                <IconBadge tone="surface">
                  <IconPerson size={20} color={c.inkSoft} />
                </IconBadge>
              }
              title={guest.label}
              subtitle={inApp ? undefined : '앱 삭제 · 폰 교체 때 기록이 사라져요'}
              trailing={<IconChevronRight size={16} color={c.inkFaint} />}
              onPress={withoutLogin}
            />
          ) : null}

          <Text variant="caption1" color="inkMuted" style={styles.terms}>
            <Text
              variant="caption1"
              color="inkMuted"
              style={styles.link}
              accessibilityRole="link"
              onPress={() => openLegal('terms')}
            >
              이용약관
            </Text>
            과{' '}
            <Text
              variant="caption1"
              color="inkMuted"
              style={styles.link}
              accessibilityRole="link"
              onPress={() => openLegal('privacy')}
            >
              개인정보처리방침
            </Text>
            에 동의하고 시작해요
          </Text>

        </ActionArea>
      </ScrollView>

      <ConfirmDialog
        inline
        visible={conflict != null}
        title={conflictText?.title ?? ''}
        message={conflictText?.message ?? ''}
        cancelLabel="취소"
        confirmLabel={conflictText?.confirm ?? ''}
        tone="primary"
        onCancel={keepPhone}
        onConfirm={takeAccount}
      />

      <Snackbar
        visible={notice != null}
        heading={notice?.heading ?? ''}
        description={notice?.description}
        onDismiss={() => setNotice(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flexGrow: 1 },
  brand: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingHorizontal: screenPadding,
    paddingVertical: space['3xl'],
  },
  center: { textAlign: 'center' },
  terms: { textAlign: 'center', paddingTop: space.md },
  link: { textDecorationLine: 'underline' },
});
