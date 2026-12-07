import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type Provider, signInWith } from '@/features/auth';
import { type ColorName, radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  IconBadge,
  IconWallet,
  Row,
  Snackbar,
  Stack,
  Text,
  TextButton,
} from '@/shared/ui';

function SocialButton({
  label,
  bg,
  fg,
  mark,
  border,
  onPress,
}: {
  label: string;
  bg: ColorName;
  fg: ColorName;
  mark?: ReactNode;
  border?: boolean;
  onPress: () => void;
}) {
  const c = useColors();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.social,
        { backgroundColor: c[bg], opacity: pressed ? 0.85 : 1 },
        border ? { borderWidth: 1, borderColor: c.lineStrong } : null,
      ]}
    >
      {mark}
      <Text variant="body2" weight="bold" color={fg}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function Login() {
  const c = useColors();
  const insets = useSafeAreaInsets();

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ heading: string; description: string } | null>(null);

  const enter = () => router.replace('/budget-setup');

  const start = async (provider: Provider) => {
    if (busy) return;

    setBusy(true);
    setNotice(null);

    const result = await signInWith(provider);

    setBusy(false);

    if (result.kind === 'signedIn') enter();
    else if (result.kind === 'conflict') {
      setNotice({
        heading: '이 계정에는 이미 기록이 있어요',
        description: '이 폰의 기록과 아직 합칠 수 없어요',
      });
    } else if (result.kind === 'failed') {
      setNotice({ heading: '로그인하지 못했어요', description: '잠시 뒤 다시 시도해 주세요' });
    }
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
        <SocialButton
          label="카카오로 시작하기"
          bg="kakao"
          fg="kakaoInk"
          onPress={() => start('kakao')}
        />
        <SocialButton
          label="네이버로 시작하기"
          bg="naver"
          fg="onColor"
          onPress={() => start('naver')}
        />
        {Platform.OS === 'ios' ? (
          <SocialButton label="Apple로 시작하기" bg="inkStrong" fg="bg" onPress={enter} />
        ) : null}
        <SocialButton
          label="Google로 계속하기"
          bg="surface"
          fg="ink"
          border
          mark={
            <Text variant="headline2" weight="bold" color="google">
              G
            </Text>
          }
          onPress={() => start('google')}
        />

        <Text variant="caption1" color="inkMuted" style={styles.terms}>
          가입 시 이용약관 및 개인정보처리방침에 동의합니다
        </Text>

        <Row center>
          <TextButton label="로그인 없이 둘러보기" size="small" color="inkMuted" onPress={enter} />
        </Row>
      </ActionArea>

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
  social: {
    flexDirection: 'row',
    minHeight: 48,
    gap: space.md,
    borderRadius: radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  terms: { textAlign: 'center', paddingTop: space.md },
});
