import { StyleSheet, Text as RNText, type TextProps, type TextStyle } from 'react-native';

import {
  type ColorName,
  fontFamilyFor,
  resolveType,
  type TypeName,
  useColors,
  type Weight,
} from '../theme';

type Props = TextProps & {
  variant?: TypeName;
  weight?: Weight;
  color?: ColorName;
};

export function textStyle(variant: TypeName, weight?: Weight): TextStyle {
  const { fontWeight, ...scale } = resolveType(variant, weight);

  return { ...scale, fontFamily: fontFamilyFor(fontWeight) };
}

/**
 * 글씨 배율 상한. Android 최대치(200%)에 맞춘다.
 * iOS 접근성 최대(310%)에서는 고정 lineHeight 위로 글자가 넘쳐 잘린다.
 */
export const MAX_FONT_SCALE = 2;

export function Text({
  variant = 'body',
  weight,
  color = 'ink',
  style,
  maxFontSizeMultiplier = MAX_FONT_SCALE,
  ...rest
}: Props) {
  const c = useColors();

  return (
    <RNText
      style={[textStyle(variant, weight), { color: c[color] }, style]}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      {...rest}
    />
  );
}

export function NumText({ style, ...rest }: Props) {
  return <Text style={[styles.tabular, style]} {...rest} />;
}

const AMOUNT = { display: 'display3', title1: 'title1', title2Soft: 'title2', title3: 'title3' } as const;

export function AmountText({
  value,
  size = 'title1',
  color = 'ink',
  unit = '원',
  style,
}: {
  value: string;
  size?: keyof typeof AMOUNT;
  color?: ColorName;
  unit?: string;
  style?: TextStyle;
}) {
  return (
    <NumText variant={AMOUNT[size]} weight="bold" color={color} style={style}>
      {value}
      {unit}
    </NumText>
  );
}

const styles = StyleSheet.create({
  tabular: { fontVariant: ['tabular-nums'] },
});
