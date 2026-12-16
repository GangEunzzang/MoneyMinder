import { Image, StyleSheet, View } from 'react-native';

import type { Category } from '@/entities/category/model';
import { palette, radius, useColors } from '@/shared/theme';
import { CategoryIcon, IconBadge, Text } from '@/shared/ui';

import { findMerchant, MERCHANT_LOGOS, merchantLetter, merchantTint } from './merchantMark';

const SIZE = 36;
const DIMMED = 0.43;

/** 결제처 아이콘은 모든 화면이 이것으로 고른다. 화면마다 따로 고르면 같은 항목이 다른 모양이 된다. */
export function MerchantIcon({
  merchant,
  category,
  dimmed,
}: {
  merchant?: string;
  category: Pick<Category, 'icon' | 'tint' | 'tintSoft'>;
  dimmed?: boolean;
}) {
  const c = useColors();
  const name = merchant ?? '';
  const logo = findMerchant(name, MERCHANT_LOGOS);

  if (logo) {
    const tile = logo.tone === 'light' ? palette.light.surface : logo.tone === 'dark' ? palette.dark.surface : c.surface;

    return (
      <View style={[styles.tile, dimmed && styles.dimmed, { backgroundColor: tile, borderColor: c.hair }]}>
        <Image
          source={logo.source}
          accessible={false}
          style={styles.logo}
          tintColor={logo.tone === 'ink' ? c.ink : undefined}
        />
      </View>
    );
  }

  const letter = merchantLetter(name);

  if (letter) {
    const { tint, tintSoft } = merchantTint(name);

    return (
      <IconBadge tone={tintSoft} size={SIZE} dimmed={dimmed}>
        <Text variant="label1" weight="bold" color={tint} accessible={false}>
          {letter}
        </Text>
      </IconBadge>
    );
  }

  return (
    <CategoryIcon icon={category.icon} tint={category.tint} tintSoft={category.tintSoft} dimmed={dimmed} />
  );
}

const styles = StyleSheet.create({
  tile: {
    width: SIZE,
    height: SIZE,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  logo: { width: '100%', height: '100%' },
  dimmed: { opacity: DIMMED },
});
