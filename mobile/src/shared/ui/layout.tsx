import { type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type ViewProps,
  type ViewStyle,
} from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type ColorName, radius, screenPadding, space, useColors } from '../theme';
import { NumText, Text } from './Text';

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

/**
 * 화면 폭을 가로지르는 8px 구획 띠. 좌우 여백을 가진 부모 안에서 쓴다.
 * 성격이 다른 덩어리 사이에만 쓴다 — 메뉴 묶음끼리는 `thin` 으로 가는 선만 긋는다.
 */
export function Band({ thin }: { thin?: boolean }) {
  const c = useColors();

  if (thin) return <View style={[styles.bandThin, { backgroundColor: c.line }]} />;

  return <View style={[styles.band, { backgroundColor: c.band }]} />;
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

  return (
    <View style={[styles.card, { backgroundColor: c.fillSoft }, style]}>{children}</View>
  );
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

/** 맨 위 요약 값의 글자 단계. 한 줄만 바꾸면 요약을 쓰는 화면이 모두 바뀐다(D87). */
const SUMMARY_VALUE = 'heading2' as const;

/**
 * 화면 맨 위 요약. 상자 없이 이름표 한 줄 + 값 한 줄. 큰 대표 숫자는 쓰지 않는다(D67 · D87).
 * 값 하나를 오른쪽에 더 둘 때는 `side`, 배지처럼 붙일 것은 `trailing`.
 */
export function Summary({
  label,
  value,
  unit = '원',
  color,
  side,
  caption,
  captionColor = 'inkMuted',
  trailing,
  children,
}: {
  label: string;
  value: string;
  unit?: string;
  color?: ColorName;
  side?: { label: string; value: string; tone?: ColorName };
  caption?: string;
  captionColor?: ColorName;
  trailing?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Stack gap="md" style={styles.summary}>
      <Row between gap="xl" style={styles.summaryTop}>
        <Stack gap="xxs" style={styles.sectionTitle}>
          <Text variant="label1" weight="medium" color="inkMuted">
            {label}
          </Text>
          <NumText variant={SUMMARY_VALUE} weight="bold" color={color ?? 'inkStrong'}>
            {value}
            {unit}
          </NumText>
        </Stack>
        {side ? (
          <Stack gap="xxs" style={styles.summarySide}>
            <Text variant="caption1" color="inkMuted">
              {side.label}
            </Text>
            <NumText variant="label1" weight="bold" color={side.tone ?? 'inkStrong'}>
              {side.value}
            </NumText>
          </Stack>
        ) : null}
        {trailing}
      </Row>
      {caption ? (
        <Text variant="label2" color={captionColor}>
          {caption}
        </Text>
      ) : null}
      {children ? (
        <Stack gap="md" style={styles.summaryBody}>
          {children}
        </Stack>
      ) : null}
    </Stack>
  );
}

/**
 * 값 두세 개를 나란히 놓는 네모. 안에는 `Stat` 만 넣는다.
 * `filled` 는 테두리 대신 옅은 면으로 묶는다 — 칸막이(`divided`)는 같이 쓰지 않는다.
 */
export function StatBox({
  children,
  filled,
  footer,
}: {
  children: ReactNode;
  filled?: boolean;
  footer?: ReactNode;
}) {
  const c = useColors();
  const frame = [
    styles.stats,
    filled ? styles.statsFilled : styles.statsLined,
    filled ? { backgroundColor: c.fillSoft } : { borderColor: c.line },
  ];

  if (!footer) return <Row style={frame}>{children}</Row>;

  return (
    <View style={frame}>
      <Row style={styles.statsRow}>{children}</Row>
      <Stack gap="sm" style={styles.statsFooter}>
        {footer}
      </Stack>
    </View>
  );
}

/** 라벨은 값의 이름표지 색 코드가 아니다. 색은 값에만 얹는다. */
export function Stat({
  label,
  value,
  tone = 'inkStrong',
  tight,
  divided,
}: {
  label: string;
  value: string;
  tone?: ColorName;
  /** 칸 폭에 본문 크기로 안 들어가는 긴 값. */
  tight?: boolean;
  divided?: boolean;
}) {
  const c = useColors();

  return (
    <Stack
      gap="xxs"
      accessible
      accessibilityLabel={`${label} ${value}`}
      style={[styles.stat, divided && styles.statDivided, divided && { borderLeftColor: c.line }]}
    >
      <Text variant="caption1" color="inkMuted" numberOfLines={1}>
        {label}
      </Text>
      <NumText variant={tight ? 'label1' : 'body2'} weight="bold" color={tone} numberOfLines={1}>
        {value}
      </NumText>
    </Stack>
  );
}

/** 화면이나 섹션 끝의 보조 설명. */
export function Note({ children }: { children: string }) {
  return (
    <Text variant="caption1" color="inkMuted" style={styles.note}>
      {children}
    </Text>
  );
}

/** 스크롤 영역 아래에 고정되는 주 행동 영역. ScrollView 의 형제로 둔다. */
/**
 * 입력 칸이 있는 화면의 본문 + 아래 단추를 감싼다. 키보드가 올라오면 단추가 키보드 위로 같이 올라온다.
 * 감싸지 않으면 저장 단추가 키보드에 가려 키보드를 내려야만 누를 수 있다.
 */
export function KeyboardFrame({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  // 아래 단추는 홈 표시줄만큼 띄워져 있다. 키보드 위에서는 그 여백이 필요 없어 그만큼 덜 올린다.
  const overlap = Math.max(0, insets.bottom - space['3xl']);

  return (
    <KeyboardAvoidingView
      style={styles.fill}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? -overlap : 0}
    >
      {children}
    </KeyboardAvoidingView>
  );
}

export function ActionArea({ children, row }: { children: ReactNode; row?: boolean }) {
  const c = useColors();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.action,
        row && styles.actionRow,
        { backgroundColor: c.bg, paddingBottom: Math.max(insets.bottom, space['3xl']) },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  summary: { paddingTop: space.md, paddingBottom: space['4xl'] },
  summaryTop: { alignItems: 'flex-end' },
  summarySide: { alignItems: 'flex-end' },
  summaryBody: { paddingTop: space.md },
  note: { paddingTop: space['3xl'] },
  action: { paddingHorizontal: screenPadding, paddingTop: space.xl, gap: space.md },
  actionRow: { flexDirection: 'row' },
  row: { flexDirection: 'row', alignItems: 'center' },
  stack: { flexDirection: 'column' },
  between: { justifyContent: 'space-between' },
  center: { alignItems: 'center', justifyContent: 'center' },
  spring: { flex: 1 },
  divider: { height: 1 },
  band: { height: space.md, marginHorizontal: -screenPadding },
  bandThin: { height: 1, marginVertical: space.sm },
  sectionHeader: { alignItems: 'flex-end', paddingBottom: space.md },
  sectionTitle: { flex: 1 },
  body: { flex: 1, paddingHorizontal: screenPadding },
  card: { borderRadius: radius.card, padding: space['3xl'] },
  hero: { borderRadius: radius.card, padding: space['4xl'] },
  stats: { alignItems: 'stretch', borderRadius: radius.lg },
  statsLined: { borderWidth: 1 },
  statsFilled: { paddingVertical: space.xs, paddingHorizontal: space.sm },
  statsRow: { alignItems: 'stretch' },
  statsFooter: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  stat: { flex: 1, paddingVertical: space.xl, paddingHorizontal: space.lg },
  statDivided: { borderLeftWidth: 1 },
});
