import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { radius, space, useColors } from '@/shared/theme';
import { Text } from '@/shared/ui';

import { AppleSignInButton } from './AppleSignInButton';
import { type LoginOption, PROVIDER_BUTTON } from './providerBrand';
import { ProviderMark } from './ProviderMark';

export function ProviderButton({
  provider,
  busy,
  disabled,
  onPress,
}: {
  provider: LoginOption;
  /** 이 버튼으로 로그인하는 중이다. */
  busy?: boolean;
  /** 다른 버튼이 로그인 중이라 누를 수 없다. */
  disabled?: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  const brand = PROVIDER_BUTTON[provider];

  if (provider === 'apple' && !busy) {
    return (
      <AppleSignInButton
        cornerRadius={radius.xl}
        disabled={Boolean(disabled)}
        style={styles.appleButton}
        onPress={onPress}
      />
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={brand.label}
      accessibilityState={{ busy: Boolean(busy), disabled: Boolean(busy || disabled) }}
      disabled={busy || disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: c[brand.fill] },
        brand.line ? { borderWidth: 1, borderColor: c[brand.line] } : null,
        pressed ? styles.pressed : null,
        disabled ? styles.disabled : null,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={c[brand.ink]} /> : <ProviderMark provider={provider} />}
      <Text variant="body2" weight="bold" color={brand.ink} style={styles.label}>
        {busy ? '로그인하는 중' : brand.label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    minHeight: 48,
    gap: space.md,
    paddingHorizontal: space.md,
    borderRadius: radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appleButton: { height: 48 },
  label: { flexShrink: 1 },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.4 },
});
