import { Image, StyleSheet, View } from 'react-native';

import type { Category } from '@/entities/category/model';
import { palette, radius, useColors } from '@/shared/theme';
import { CategoryIcon, IconBadge, Text } from '@/shared/ui';

import { findMerchant, MERCHANT_LOGOS, merchantLetter, merchantTint } from './merchantMark';

const SIZE = 36;

export function MerchantIcon({
  merchant,
  category,
}: {
  merchant?: string;
  category: Pick<Category, 'icon' | 'tint' | 'tintSoft'>;
}) {
  const c = useColors();
  const name = merchant ?? '';
  const logo = findMerchant(name, MERCHANT_LOGOS);

  if (logo) {
    const tile = logo.tone === 'light' ? palette.light.surface : logo.tone === 'dark' ? palette.dark.surface : c.surface;

    return (
      <View style={[styles.tile, { backgroundColor: tile, borderColor: c.hair }]}>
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
      <IconBadge tone={tintSoft} size={SIZE}>
        <Text variant="label1" weight="bold" color={tint} accessible={false}>
          {letter}
        </Text>
      </IconBadge>
    );
  }

  return <CategoryIcon icon={category.icon} tint={category.tint} tintSoft={category.tintSoft} />;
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
});
