import { type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { type ColorName, radius, space, useColors } from '../theme';
import { PressOverlay } from './interaction';
import { Row, Stack } from './layout';
import { IconCheck, IconChevronRight } from './solar-icons';
import { NumText, Text } from './Text';

function Cell({ children, onPress, boxed }: { children: ReactNode; onPress?: () => void; boxed?: boolean }) {
  const c = useColors();
  const box = boxed ? [styles.box, { backgroundColor: c.fill }] : undefined;

  if (!onPress) return boxed ? <View style={box}>{children}</View> : <>{children}</>;

  return (
    <Pressable onPress={onPress} accessibilityRole={boxed ? 'button' : undefined} style={box}>
      {({ pressed }) => (
        <>
          <PressOverlay pressed={pressed} strength="light" radius={radius.card} bleed={boxed ? 0 : space.xl} />
          {children}
        </>
      )}
    </Pressable>
  );
}

type Props = {
  leading?: ReactNode;
  title: string;
  subtitle?: string;
  subtitleColor?: ColorName;
  below?: ReactNode;
  value?: string;
  valueColor?: ColorName;
  /** `below` 가 행마다 같은 폭으로 끝나게 값을 제목 줄에 둔다. */
  valueOnTitle?: boolean;
  trailing?: ReactNode;
  /** 누를 수 있는 행에는 선을 긋지 않는다. onPress 가 있으면 무시된다. */
  divider?: boolean;
  dimmed?: boolean;
  /** 화면 끝의 따로 선 선택지. 면 위 상자로 그리고 단추로 읽힌다. */
  boxed?: boolean;
  onPress?: () => void;
};

export function ListRow({
  leading,
  title,
  subtitle,
  subtitleColor = 'inkMuted',
  below,
  value,
  valueColor = 'ink',
  valueOnTitle,
  trailing,
  divider,
  dimmed,
  boxed,
  onPress,
}: Props) {
  const valueText = value ? (
    <NumText variant="body2" weight="bold" color={dimmed ? 'inkMuted' : valueColor}>
      {value}
    </NumText>
  ) : null;
  const titleText = (
    <Text
      variant="body2"
      weight="medium"
      color={dimmed ? 'inkMuted' : 'ink'}
      numberOfLines={1}
      style={valueOnTitle ? styles.mid : undefined}
    >
      {title}
    </Text>
  );

  return (
    <Cell onPress={onPress} boxed={boxed}>
      <Row gap="md" py="xl" divider={divider && !onPress && !boxed}>
        {leading ? <View style={styles.leading}>{leading}</View> : null}
        <Stack style={styles.mid}>
          {valueOnTitle ? (
            <Row gap="md">
              {titleText}
              {valueText}
            </Row>
          ) : (
            titleText
          )}
          {subtitle ? (
            <Text variant="label2" color={subtitleColor} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
          {below ? <View style={styles.below}>{below}</View> : null}
        </Stack>
        {valueOnTitle ? null : valueText}
        {trailing}
      </Row>
    </Cell>
  );
}

export function SettingRow({
  label,
  value,
  trailing,
  divider,
  dimmed,
  danger,
  onPress,
}: {
  label: string;
  value?: string;
  trailing?: ReactNode;
  divider?: boolean;
  dimmed?: boolean;
  /** 되돌릴 수 없는 줄. dimmed 가 "못 누름"이라 위험한 줄은 다른 표시가 필요하다. */
  danger?: boolean;
  onPress?: () => void;
}) {
  const c = useColors();

  return (
    <Cell onPress={onPress}>
      <Row gap="md" py="xl" divider={divider && !onPress} style={styles.setting}>
        <Text
          variant="body2"
          weight="medium"
          color={danger ? 'negative' : dimmed ? 'disabledInk' : 'ink'}
          style={styles.mid}
          numberOfLines={1}
        >
          {label}
        </Text>
        {value ? (
          <Text variant="body2" color={dimmed ? 'disabledInk' : 'inkMuted'} numberOfLines={1}>
            {value}
          </Text>
        ) : null}
        {trailing ?? (onPress ? <IconChevronRight size={16} color={c.inkFaint} /> : null)}
      </Row>
    </Cell>
  );
}

/** 시트에서 하나를 고르는 줄. 고른 줄에만 체크가 붙고, 이동 줄이 아니라 화살표는 없다. */
export function SheetOption({
  label,
  value,
  leading,
  selected,
  onPress,
}: {
  label: string;
  value?: string;
  leading?: ReactNode;
  selected?: boolean;
  onPress: () => void;
}) {
  const c = useColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
    >
      {({ pressed }) => (
        <>
          <PressOverlay pressed={pressed} strength="light" radius={radius.card} bleed={space.xl} />
          <Row gap="xl" style={styles.option}>
            {leading}
            <Text
              variant="body1"
              weight={selected ? 'bold' : 'medium'}
              color={selected ? 'brand' : 'ink'}
              style={styles.mid}
              numberOfLines={1}
            >
              {label}
            </Text>
            {value ? (
              <Text variant="label1" color="inkMuted" numberOfLines={1}>
                {value}
              </Text>
            ) : null}
            {selected ? <IconCheck size={22} color={c.brand} /> : null}
          </Row>
        </>
      )}
    </Pressable>
  );
}

export function IconBadge({
  children,
  tone = 'fill',
  size = 36,
  round = 'lg',
  dimmed,
}: {
  children: ReactNode;
  tone?: ColorName;
  size?: number;
  round?: keyof typeof radius;
  dimmed?: boolean;
}) {
  const c = useColors();

  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: radius[round],
          backgroundColor: c[tone],
          opacity: dimmed ? 0.43 : 1,
        },
      ]}
    >
      {children}
    </View>
  );
}

export function ColorSwatch({ color }: { color: ColorName }) {
  const c = useColors();

  return <View style={[styles.swatch, { backgroundColor: c[color] }]} />;
}

const styles = StyleSheet.create({
  leading: { paddingRight: space.md },
  box: { borderRadius: radius.card, paddingHorizontal: space['3xl'] },
  setting: { minHeight: 48 },
  option: { minHeight: 60 },
  mid: { flex: 1, minWidth: 0 },
  below: { paddingTop: space.sm },
  badge: { alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 36, height: 24, borderRadius: radius.sm },
});
