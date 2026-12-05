import { type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewProps, type ViewStyle } from 'react-native';

import { radius, screenPadding, space, useColors } from '../theme';
import { Text } from './Text';

type Gap = keyof typeof space;

type RowProps = ViewProps & {
  gap?: Gap;
  between?: boolean;
  center?: boolean;
  divider?: boolean;
  py?: Gap;
};

export function Row({ gap, between, center, divider, py, style, ...rest }: RowProps) {
  const c = useColors();

  return (
    <View
      style={[
        styles.row,
        gap != null && { gap: space[gap] },
        // center 가 justifyContent 도 잡는다. between 이 뒤에 와야 `<Row between center>` 가 양끝 정렬로 남는다.
        center && styles.center,
        between && styles.between,
        py != null && { paddingVertical: space[py] },
        divider && { borderTopWidth: 1, borderTopColor: c.line },
        style,
      ]}
      {...rest}
    />
  );
}

type StackProps = ViewProps & { gap?: Gap; center?: boolean };

export function Stack({ gap, center, style, ...rest }: StackProps) {
  return (
    <View
      style={[styles.stack, gap != null && { gap: space[gap] }, center && styles.center, style]}
      {...rest}
    />
  );
}

export function Spring() {
  return <View style={styles.spring} />;
}

export function Divider({ style }: { style?: ViewStyle }) {
  const c = useColors();

  return <View style={[styles.divider, { backgroundColor: c.line }, style]} />;
}

/** 화면 폭을 가로지르는 8px 구획 띠. 좌우 여백을 가진 부모 안에서 쓴다. */
export function Band() {
  const c = useColors();

  return <View style={[styles.band, { backgroundColor: c.bgAlt }]} />;
}

const HEADING = {
  xsmall: { variant: 'label1', color: 'inkMuted' },
  small: { variant: 'headline2', color: 'inkStrong' },
  medium: { variant: 'heading2', color: 'inkStrong' },
} as const;

export function SectionHeader({
  title,
  meta,
  accent,
  first,
  size = 'small',
  trailing,
  onPressMeta,
}: {
  title: string;
  meta?: string;
  accent?: boolean;
  first?: boolean;
  size?: keyof typeof HEADING;
  trailing?: ReactNode;
  onPressMeta?: () => void;
}) {
  const heading = HEADING[size];
  const metaNode = meta ? (
    <Text
      variant="label1"
      weight={onPressMeta ? 'bold' : 'regular'}
      color={accent ? 'brand' : 'inkMuted'}
    >
      {meta}
    </Text>
  ) : null;

  return (
    <Row
      between
      gap="xl"
      style={[styles.sectionHeader, { paddingTop: first ? space.xl : space['5xl'] }]}
    >
      <Text variant={heading.variant} weight="bold" color={heading.color} style={styles.sectionTitle}>
        {title}
      </Text>
      {trailing}
      {metaNode && onPressMeta ? (
        <Pressable accessibilityRole="button" hitSlop={10} onPress={onPressMeta}>
          {metaNode}
        </Pressable>
      ) : (
        metaNode
      )}
    </Row>
  );
}

export function ScreenBody({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.body, style]}>{children}</View>;
}

/** `list` 는 행이 자기 여백을 갖는 묶음 — 면 없이 행만 놓는다. */
export function Card({
  children,
  list,
  style,
}: {
  children: ReactNode;
  list?: boolean;
  style?: ViewStyle;
}) {
  const c = useColors();

  if (list) return <View style={style}>{children}</View>;

  return <View style={[styles.card, { backgroundColor: c.fillSoft }, style]}>{children}</View>;
}

export function HeroCard({
  children,
  gap,
  style,
}: {
  children: ReactNode;
  gap?: Gap;
  style?: ViewStyle;
}) {
  const c = useColors();

  return (
    <Stack gap={gap} style={[styles.hero, { backgroundColor: c.brandFill }, style]}>
      {children}
    </Stack>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  stack: { flexDirection: 'column' },
  between: { justifyContent: 'space-between' },
  center: { alignItems: 'center', justifyContent: 'center' },
  spring: { flex: 1 },
  divider: { height: 1 },
  band: { height: space.md, marginHorizontal: -screenPadding },
  sectionHeader: { alignItems: 'flex-end', paddingBottom: space.md },
  sectionTitle: { flex: 1 },
  body: { flex: 1, paddingHorizontal: screenPadding },
  card: { borderRadius: radius.card, padding: space['3xl'] },
  hero: { borderRadius: radius.card, padding: space['4xl'] },
});
