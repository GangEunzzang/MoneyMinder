import { type ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, View, type ViewStyle } from 'react-native';

import { type ColorName, type MontageType, radius, space, useColors } from '../theme';
import { PressOverlay } from './interaction';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'outlined' | 'danger' | 'negative';
type Size = 'large' | 'medium' | 'small';

const SIZE: Record<Size, { height: number; px: number; gap: number; radius: number; text: MontageType }> = {
  large: { height: 48, px: space['4xl'], gap: space.sm, radius: radius.xl, text: 'body2' },
  medium: { height: 40, px: space['3xl'], gap: space.xs, radius: radius.lg, text: 'label1' },
  small: { height: 32, px: space.xl, gap: space.xs, radius: radius.md, text: 'caption1' },
};

const LEGACY_SIZE = { md: 'large', sm: 'large' } as const;

type Props = {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  icon?: ReactNode;
  disabled?: boolean;
  /** 저장할 수 없어 보이지만 눌리기는 하는 상태. 막아버리면 왜 안 되는지 말해줄 기회가 사라진다. */
  muted?: boolean;
  size?: Size | keyof typeof LEGACY_SIZE;
  labelColor?: ColorName;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  muted,
  size = 'large',
  labelColor,
  style,
}: Props) {
  const c = useColors();
  const s = SIZE[size in LEGACY_SIZE ? LEGACY_SIZE[size as keyof typeof LEGACY_SIZE] : (size as Size)];
  const outlined = variant === 'outlined';
  const tone = {
    primary: { bg: c.brandFill, fg: 'onColor', strength: 'strong' },
    secondary: { bg: c.fill, fg: 'inkSoft', strength: 'normal' },
    outlined: { bg: 'transparent', fg: 'ink', strength: 'light' },
    danger: { bg: c.negativeFill, fg: 'negativeStrong', strength: 'strong' },
    negative: { bg: c.negative, fg: 'onColor', strength: 'strong' },
  } as const;
  const off = disabled || muted;
  const shown = off
    ? { bg: outlined ? 'transparent' : c.disabledFill, fg: 'disabledInk' as const, strength: 'normal' as const }
    : tone[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.base,
        {
          minHeight: s.height,
          paddingHorizontal: s.px,
          gap: s.gap,
          borderRadius: s.radius,
          backgroundColor: shown.bg,
        },
        outlined && { borderWidth: 1, borderColor: c.lineStrong },
        style,
      ]}
    >
      {({ pressed }) => (
        <>
          <PressOverlay pressed={pressed && !off} strength={shown.strength} />
          {icon}
          <Text variant={s.text} weight="bold" color={labelColor ?? shown.fg}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function TextButton({
  label,
  onPress,
  color = 'brand',
  size = 'medium',
  disabled,
}: {
  label: string;
  onPress?: () => void;
  color?: ColorName;
  size?: 'medium' | 'small';
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      hitSlop={8}
      onPress={onPress}
      style={[styles.textButton, { minHeight: size === 'medium' ? 32 : 28 }]}
    >
      {({ pressed }) => (
        <>
          <PressOverlay pressed={pressed} strength="light" radius={radius.md} bleed={space.md} />
          <Text
            variant={size === 'medium' ? 'body2' : 'label1'}
            weight="bold"
            color={disabled ? 'disabledInk' : color}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const ICON_BUTTON = {
  normal: { box: 36, radius: radius.md },
  solid: { box: 40, radius: radius.pill },
  outlined: { box: 40, radius: radius.pill },
} as const;

/** normal 은 24 아이콘, solid·outlined 는 18 아이콘을 넣는다. */
export function IconButton({
  children,
  label,
  onPress,
  variant = 'normal',
  active,
  style,
}: {
  children: ReactNode;
  label: string;
  onPress?: () => void;
  variant?: keyof typeof ICON_BUTTON;
  active?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const s = ICON_BUTTON[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
      hitSlop={variant === 'normal' ? 6 : 2}
      onPress={onPress}
      style={[
        styles.iconButton,
        { width: s.box, height: s.box, borderRadius: s.radius },
        variant === 'solid' && { backgroundColor: c.brandFill },
        variant === 'outlined' && { borderWidth: 1, borderColor: c.lineStrong },
        style,
      ]}
    >
      {({ pressed }) => (
        <>
          <PressOverlay
            pressed={pressed}
            strength={variant === 'solid' ? 'strong' : 'light'}
            radius={s.radius}
          />
          <View>{children}</View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  textButton: { alignItems: 'center', justifyContent: 'center' },
  iconButton: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
