import { StyleSheet, View } from 'react-native';

import { type ColorName, radius, softOf, space, useColors } from '@/shared/theme';
import { IconCard, IconWallet, Stack, Text } from '@/shared/ui';

import type { PaymentKind } from './model';

/** 결제수단을 실물 카드 비율로 보여 주는 앞면. 색 · 이름이 바뀌면 바로 따라 바뀐다. */
export function CardFace({
  name,
  kind,
  color,
  caption,
}: {
  name: string;
  kind: PaymentKind;
  color: ColorName;
  caption: string;
}) {
  const c = useColors();

  return (
    <View style={[styles.face, { backgroundColor: c[color] }]}>
      <View style={styles.top}>
        <Text variant="label2" weight="medium" color="onColorHigh">
          {caption}
        </Text>
        {kind === 'card' ? (
          <IconCard size={22} color={c.onColor} />
        ) : (
          <IconWallet size={22} color={c.onColor} />
        )}
      </View>
      <Stack gap="xxs">
        {kind === 'card' ? <View style={[styles.chip, { backgroundColor: c.onColorSoft }]} /> : null}
        <Text variant="headline2" weight="bold" color={name ? 'onColor' : 'onColorMid'} numberOfLines={1}>
          {name || '이름 없음'}
        </Text>
      </Stack>
    </View>
  );
}

const styles = StyleSheet.create({
  face: {
    width: 240,
    aspectRatio: 1.586,
    alignSelf: 'center',
    borderRadius: radius.xl,
    padding: space['2xl'],
    justifyContent: 'space-between',
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chip: { width: 34, height: 24, borderRadius: radius.sm, marginBottom: space.md },
});

const LEGACY_SOFT: Partial<Record<ColorName, ColorName>> = {
  violet: 'violetSoft',
  violetDeep: 'violetSoft',
  mint: 'mintSoft',
  peach: 'peachSoft',
  red: 'redSoft',
  mist: 'fill',
  smoke: 'fill',
};

/** 목록 · 고르기 줄 앞 아이콘. 옅은 바탕 위에 그 결제수단 색으로 카드 · 지갑을 그린다. */
export function CardThumb({ kind, color }: { kind: PaymentKind; color: ColorName }) {
  const c = useColors();
  const soft = LEGACY_SOFT[color] ?? softOf(color);

  return (
    <View style={[thumb.tile, { backgroundColor: c[soft] }]}>
      {kind === 'card' ? <IconCard size={22} color={c[color]} /> : <IconWallet size={22} color={c[color]} />}
    </View>
  );
}

const thumb = StyleSheet.create({
  tile: {
    width: 40,
    height: 40,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
