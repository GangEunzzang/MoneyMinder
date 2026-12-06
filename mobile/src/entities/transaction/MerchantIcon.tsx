import { Image, StyleSheet } from 'react-native';

import type { Category } from '@/entities/category/model';
import { radius, useColors } from '@/shared/theme';
import { CategoryIcon, IconBadge, Text } from '@/shared/ui';

import { findMerchantLogo, merchantLetter, merchantTint } from './merchantMark';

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
  const logo = findMerchantLogo(name);

  if (logo) {
    return <Image source={logo} accessible={false} style={[styles.logo, { borderColor: c.hair }]} />;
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
  logo: { width: SIZE, height: SIZE, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
});
