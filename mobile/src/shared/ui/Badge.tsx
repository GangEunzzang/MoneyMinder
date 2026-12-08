import { StyleSheet, View } from 'react-native';

import { type ColorName, radius, space, useColors } from '../theme';
import { Text } from './Text';

const TONE: Record<string, { fg: ColorName; bg: ColorName }> = {
  neutral: { fg: 'inkMuted', bg: 'fill' },
  brand: { fg: 'brand', bg: 'brandSoft' },
  positive: { fg: 'positive', bg: 'positiveSoft' },
  caution: { fg: 'caution', bg: 'cautionSoft' },
  negative: { fg: 'negative', bg: 'negativeSoft' },
};

export function ContentBadge({
  label,
  tone = 'brand',
}: {
  label: string;
  tone?: 'neutral' | 'brand' | 'positive' | 'caution' | 'negative';
}) {
  const c = useColors();
  const t = TONE[tone];

  return (
    <View style={[styles.badge, { backgroundColor: c[t.bg] }]}>
      <Text variant="caption1" weight="medium" color={t.fg} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingVertical: space.xs,
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
  },
});
