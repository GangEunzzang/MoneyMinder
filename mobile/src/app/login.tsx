import { router, useLocalSearchParams } from 'expo-router';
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
  LINKED_FLASH,
  type LoginOption,
  noticeFor,
  type Provider,
  ProviderArea,
  type ProviderLayout,
  signInWith,
  type SignInResult,
  stayGuest,
} from '@/features/auth';
import { clearLocalRecords } from '@/features/sync';
import { openLegal } from '@/shared/lib/legal';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  ConfirmDialog,
  IconBadge,
  IconWallet,
  Row,
  SectionMessage,
  Snackbar,
  Stack,
  Text,
  TextButton,
} from '@/shared/ui';

const PROVIDERS: Provider[] = ['kakao', 'naver', 'google'];

type Conflict = Extract<SignInResult, { kind: 'conflict' }>;

/** 개발 빌드에서만 주소로 배치를 바꿔 본다. 출시 빌드는 늘 격자에 세 제공자다. */
function usePreview(): { layout: ProviderLayout; providers: LoginOption[]; phrase: boolean } {
  const params = useLocalSearchParams<{ layout?: string; apple?: string; phrase?: string }>();

  if (!__DEV__) return { layout: 'grid', providers: PROVIDERS, phrase: false };

  return {
    layout: params.layout === 'stacked' ? 'stacked' : 'grid',
    providers: params.apple === '1' ? [...PROVIDERS, 'apple'] : PROVIDERS,
    phrase: params.phrase === '1',
  };
}

export default function Login() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const onboarded = useAppState((s) => s.onboarded);
  const account = useSession((s) => s.account.kind);

  const preview = usePreview();
  const [busy, setBusy] = useState<Provider | null>(null);
  const [notice, setNotice] = useState<{ heading: string; description: string } | null>(null);
  const [conflict, setConflict] = useState<Conflict | null>(null);

  const guest = guestChoice(onboarded, account);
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
    if (busy || provider === 'apple') return;

    setBusy(provider);
    setNotice(null);

    const result = await signInWith(provider);

    setBusy(null);

    if (result.kind === 'signedIn') enter(result.link === 'LINKED' ? LINKED_FLASH : undefined);
    else if (result.kind === 'conflict') setConflict(result);
    else setNotice(noticeFor(result));
  };

  const takeAccount = async () => {
    if (!conflict) return;

    const { pending } = conflict;

    setConflict(null);
    await adoptAccountRecords(pending);
    clearLocalRecords();
    enter();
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
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
        <Stack gap="3xl" style={styles.brand}>
          <IconBadge tone="brandFill" size={56} round="2xl">
            <IconWallet size={28} color={c.onColor} />
          </IconBadge>
          <Stack gap="md">
            <Text variant="title3" weight="bold" color="inkStrong">
              오늘 쓴 돈,{'\n'}한 번에 정리해요
            </Text>
            <Text variant="body2" color="inkMuted">
              결제 알림을 자동으로 기록하고{'\n'}무지출 미션으로 아껴요
            </Text>
          </Stack>
        </Stack>

        <ActionArea>
          {account === 'expired' ? (
            <SectionMessage
              title="다시 로그인해 주세요"
              description="오래 쓰지 않아 로그인이 풀렸어요. 기록은 그대로 있어요."
            />
          ) : null}

          <Stack gap="sm">
            {account === 'expired' ? null : (
              <Text variant="caption1" color="inkMuted">
                로그인하고 기록 보관하기
              </Text>
            )}
            <ProviderArea
              providers={preview.providers}
              layout={preview.layout}
              phrase={preview.phrase}
              busy={busy}
              onPress={start}
            />
          </Stack>

          <Text variant="caption1" color="inkMuted" style={styles.terms}>
            계속하면{' '}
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
            에 동의하게 돼요
          </Text>

          {guest ? (
            <Row center>
              <TextButton label={guest.label} size="small" color="inkMuted" onPress={withoutLogin} />
            </Row>
          ) : null}
        </ActionArea>
      </ScrollView>

      <ConfirmDialog
        visible={conflict != null}
        title={conflictText?.title ?? ''}
        message={conflictText?.message ?? ''}
        cancelLabel="취소"
        confirmLabel={conflict?.accountRecords === 0 ? '들어가기' : '계정의 기록 쓰기'}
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
  terms: { textAlign: 'center', paddingTop: space.md },
  link: { textDecorationLine: 'underline' },
});
