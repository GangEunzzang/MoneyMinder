import { router } from 'expo-router';
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type ColorName, radius, screenPadding, space, useColors } from '@/shared/theme';
import { ActionArea, IconBadge, IconWallet, Row, Stack, Text, TextButton } from '@/shared/ui';

function openLegal(slug: string) {
  router.push({ pathname: '/legal/[slug]', params: { slug } });
}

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

  // 로컬 우선 앱이라 로그인은 아직 통과만 시킨다. 동기화를 붙일 때 실제 인증이 들어온다.
  const enter = () => router.replace('/budget-setup');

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
        <SocialButton label="카카오로 시작하기" bg="kakao" fg="kakaoInk" onPress={enter} />
        <SocialButton label="Apple로 시작하기" bg="inkStrong" fg="bg" onPress={enter} />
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
          onPress={enter}
        />

        <Text variant="caption1" color="inkMuted" style={styles.terms}>
          가입 시{' '}
          <Text
            variant="caption1"
            color="inkSoft"
            accessibilityRole="link"
            style={styles.link}
            onPress={() => openLegal('terms')}
          >
            이용약관
          </Text>
          {' 및 '}
          <Text
            variant="caption1"
            color="inkSoft"
            accessibilityRole="link"
            style={styles.link}
            onPress={() => openLegal('privacy')}
          >
            개인정보처리방침
          </Text>
          에 동의합니다
        </Text>

        <Row center>
          <TextButton label="로그인 없이 둘러보기" size="small" color="inkMuted" onPress={enter} />
        </Row>
      </ActionArea>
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
  link: { textDecorationLine: 'underline' },
});
