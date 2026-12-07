import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppState } from '@/entities/app/store';
import { useSession } from '@/entities/session/store';
import {
  adoptAccountRecords,
  conflictMessage,
  continueWithoutLogin,
  guestChoice,
  LINKED_FLASH,
  noticeFor,
  type Provider,
  ProviderButton,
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

export default function Login() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const onboarded = useAppState((s) => s.onboarded);
  const account = useSession((s) => s.account.kind);

  const [busy, setBusy] = useState<Provider | null>(null);
  const [notice, setNotice] = useState<{ heading: string; description: string } | null>(null);
  const [conflict, setConflict] = useState<Conflict | null>(null);

  const guest = guestChoice(onboarded, account);

  const enter = (flash?: string) => {
    const session = useSession.getState();

    if (flash) session.setFlash(flash);
    // 다시 맞추기 전까지 예전 상태가 남아 있으면 로그인 화면으로 되돌려 보낸다.
    session.setAccount({ kind: 'unknown' });
    session.resync();
    router.replace(onboarded ? '/' : '/budget-setup');
  };

  const start = async (provider: Provider) => {
    if (busy) return;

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

    if (guest.action === 'close') return router.back();
    if (guest.action === 'startOver') {
      await continueWithoutLogin();

      return enter();
    }

    router.replace('/budget-setup');
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Stack gap="4xl" center style={styles.brand}>
        <IconBadge tone="brandFill" size={64} round="2xl">
          <IconWallet size={32} color={c.onColor} />
        </IconBadge>
        <Stack gap="xs" center>
          <Text variant="heading1" weight="bold" color="inkStrong">
            머니마인더
          </Text>
          <Text variant="body2" color="inkMuted">
            무지출 미션이 있는 가계부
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

        {PROVIDERS.map((provider) => (
          <ProviderButton
            key={provider}
            provider={provider}
            busy={busy === provider}
            disabled={busy != null && busy !== provider}
            onPress={() => start(provider)}
          />
        ))}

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

      <ConfirmDialog
        visible={conflict != null}
        title="이 계정에 이미 기록이 있어요"
        message={conflict ? conflictMessage(conflict.accountRecords, conflict.phoneRecords) : ''}
        cancelLabel="취소"
        confirmLabel="계정의 기록 쓰기"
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
  brand: { flex: 1, paddingHorizontal: screenPadding },
  terms: { textAlign: 'center', paddingTop: space.md },
  link: { textDecorationLine: 'underline' },
});
