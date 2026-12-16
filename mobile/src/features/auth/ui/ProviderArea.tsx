import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { radius, space, useColors } from '@/shared/theme';
import { Stack, Text } from '@/shared/ui';

import { type LoginOption, PROVIDER_BUTTON, PROVIDER_SHORT, type ProviderLayout } from './providerBrand';
import { ProviderButton } from './ProviderButton';
import { ProviderMark } from './ProviderMark';
import { GRID_FONT_LIMIT, gridRows, layoutFor } from './splitProviders';

type Props = {
  providers: LoginOption[];
  layout?: ProviderLayout;
  busy: LoginOption | null;
  onPress: (provider: LoginOption) => void;
};

function Tile({
  provider,
  busy,
  disabled,
  onPress,
}: {
  provider: LoginOption;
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
        styles.cell,
        styles.tile,
        { backgroundColor: c[brand.fill] },
        pressed ? styles.pressed : null,
        disabled ? styles.disabled : null,
      ]}
    >
      <View style={[styles.content, brand.line ? { borderWidth: 1, borderColor: c[brand.line] } : null]}>
        {busy ? <ActivityIndicator size="small" color={c[brand.ink]} /> : <ProviderMark provider={provider} />}
        {busy ? null : (
          <Text
            variant="label1"
            weight="bold"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            maxFontSizeMultiplier={GRID_FONT_LIMIT}
            style={styles.label}
            color={brand.ink}
          >
            {brand.label}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

/** 네이버 N 은 가이드 최소 18 — ProviderMark 가 네이버를 2 작게 그린다. */
const ICON_MARK: Record<LoginOption, number> = { kakao: 24, naver: 20, google: 22, apple: 24 };

function Circle({
  provider,
  busy,
  disabled,
  onPress,
}: {
  provider: LoginOption;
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
        styles.circle,
        { backgroundColor: c[brand.fill] },
        brand.line ? { borderWidth: 1, borderColor: c[brand.line] } : null,
        pressed ? styles.pressed : null,
        disabled ? styles.disabled : null,
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={c[brand.ink]} />
      ) : (
        <ProviderMark provider={provider} size={ICON_MARK[provider]} />
      )}
    </Pressable>
  );
}

/** 로그인 방법이 늘어도 화면이 버튼 더미가 되지 않게 배치를 한 곳에서 고른다. */
export function ProviderArea({ providers, layout = 'grid', busy, onPress }: Props) {
  const { fontScale } = useWindowDimensions();
  const blocked = (provider: LoginOption) => busy != null && busy !== provider;
  const shape = layoutFor(layout, fontScale);

  if (shape === 'icons') {
    return (
      <View style={styles.icons}>
        {providers.map((provider) => (
          <Stack key={provider} gap="sm" center>
            <Circle
              provider={provider}
              busy={busy === provider}
              disabled={blocked(provider)}
              onPress={() => onPress(provider)}
            />
            <Text variant="caption1" color="inkSoft" maxFontSizeMultiplier={1.5} accessible={false}>
              {PROVIDER_SHORT[provider]}
            </Text>
          </Stack>
        ))}
      </View>
    );
  }

  if (shape === 'stacked') {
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
  icons: { flexDirection: 'row', justifyContent: 'center', gap: space['3xl'] },
  circle: { width: 56, height: 56, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  // 칸 너비는 내용과 무관하게 줄을 똑같이 나눈다. 문구가 긴 칸이 옆 칸을 밀지 않게 한다
  cell: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, height: 48 },
  tile: { borderRadius: radius.lg },
  // 내용과 테두리를 칸 위에 덮어 그린다. 칸 너비 계산에 끼면 긴 문구 · 테두리 칸이 옆 칸을 줄인다
  content: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.xs,
  },
  label: { flexShrink: 1 },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.4 },
});
