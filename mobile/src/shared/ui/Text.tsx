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

export function Text({ variant = 'body', weight, color = 'ink', style, ...rest }: Props) {
  const c = useColors();

  return <RNText style={[textStyle(variant, weight), { color: c[color] }, style]} {...rest} />;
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
