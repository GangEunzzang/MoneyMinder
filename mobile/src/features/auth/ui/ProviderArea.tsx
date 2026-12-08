import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { radius, space, useColors } from '@/shared/theme';
import { Stack, Text } from '@/shared/ui';

import { type LoginOption, PROVIDER_BUTTON, PROVIDER_NAME, type ProviderLayout } from './providerBrand';
import { ProviderButton } from './ProviderButton';
import { ProviderMark } from './ProviderMark';
import { GRID_FONT_LIMIT, gridRows, layoutFor } from './splitProviders';

type Props = {
  providers: LoginOption[];
  layout?: ProviderLayout;
  /** 격자에서도 이름 대신 문구를 다 적는다. */
  phrase?: boolean;
  busy: LoginOption | null;
  onPress: (provider: LoginOption) => void;
};

function Tile({
  provider,
  phrase,
  busy,
  disabled,
  onPress,
}: {
  provider: LoginOption;
  phrase: boolean;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  const brand = PROVIDER_BUTTON[provider];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={brand.label}
      accessibilityState={{ busy, disabled: busy || disabled }}
      disabled={busy || disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        { backgroundColor: c[brand.fill] },
        brand.line ? { borderWidth: 1, borderColor: c[brand.line] } : null,
        pressed ? styles.pressed : null,
        disabled ? styles.disabled : null,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={c[brand.ink]} /> : <ProviderMark provider={provider} />}
      {busy ? null : (
        <Text
          variant="label1"
          weight="bold"
          numberOfLines={1}
          maxFontSizeMultiplier={GRID_FONT_LIMIT}
          color={brand.ink}
        >
          {phrase ? brand.label : PROVIDER_NAME[provider]}
        </Text>
      )}
    </Pressable>
  );
}

/** 로그인 방법이 늘어도 화면이 버튼 더미가 되지 않게 배치를 한 곳에서 고른다. */
export function ProviderArea({ providers, layout = 'grid', phrase = false, busy, onPress }: Props) {
  const { fontScale } = useWindowDimensions();
  const blocked = (provider: LoginOption) => busy != null && busy !== provider;

  if (layoutFor(layout, fontScale) === 'stacked') {
    return (
      <Stack gap="md">
        {providers.map((provider) => (
          <ProviderButton
            key={provider}
            provider={provider}
            busy={busy === provider}
            disabled={blocked(provider)}
            onPress={() => onPress(provider)}
          />
        ))}
      </Stack>
    );
  }

  return (
    <Stack gap="sm">
      {gridRows(providers).map((row) => (
        <View key={row.join()} style={styles.row}>
          {row.map((provider) => (
            <Tile
              key={provider}
              provider={provider}
              phrase={phrase}
              busy={busy === provider}
              disabled={blocked(provider)}
              onPress={() => onPress(provider)}
            />
          ))}
        </View>
      ))}
    </Stack>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  tile: {
    flex: 1,
    height: 48,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.xs,
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.4 },
});
