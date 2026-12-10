import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ALL_TINTS, type ColorName, colorLabel, radius, space, useColors } from '../theme';
import { Row } from './layout';
import { BottomSheet } from './Sheet';
import { IconCheck, IconGrid } from './solar-icons';
import { Text } from './Text';

/** 앞에 둘 색을 몇 개 보여 주고, 맨 오른쪽 「전체」에서 모든 색을 고른다. */
const VISIBLE = 5;

export function ColorPick({
  value,
  onChange,
  choices = ALL_TINTS,
  suggested = [],
  names = {},
  shape = 'circle',
}: {
  value: ColorName;
  onChange: (next: ColorName) => void;
  choices?: ColorName[];
  /** 최근 쓴 색 · 추천 색. 앞에서부터 채운다. */
  suggested?: ColorName[];
  names?: Partial<Record<ColorName, string>>;
  /** card 면 카드 모양 색 조각으로 보여 준다(결제수단). */
  shape?: 'circle' | 'card';
}) {
  const c = useColors();
  const [all, setAll] = useState(false);
  const front = [...new Set([value, ...suggested, ...choices])].slice(0, VISIBLE);
  const nameOf = (k: ColorName) => names[k] ?? colorLabel(k);

  const swatch = (k: ColorName, size: number) => (
    <Pressable
      key={k}
      accessibilityRole="button"
      accessibilityLabel={nameOf(k)}
      accessibilityState={{ selected: k === value }}
      hitSlop={space.xs}
      onPress={() => {
        onChange(k);
        setAll(false);
      }}
      style={[
        styles.swatch,
        shape === 'card'
          ? [styles.card, { width: Math.round(size * 1.4), height: size }]
          : { width: size, height: size },
        { backgroundColor: c[k] },
      ]}
    >
      {k === value ? <IconCheck size={size > 36 ? 20 : 16} color={c.onColor} /> : null}
    </Pressable>
  );

  return (
    <>
      <Row gap="lg">
        {front.slice(0, shape === 'card' ? 4 : VISIBLE).map((k) => swatch(k, 32))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="전체 색 보기"
          hitSlop={space.xs}
          onPress={() => setAll(true)}
          style={[styles.more, { borderColor: c.lineStrong }]}
        >
          <IconGrid size={14} color={c.inkSoft} />
          <Text variant="label2" weight="medium" color="inkSoft">
            전체
          </Text>
        </Pressable>
      </Row>

      <BottomSheet visible={all} title="색 고르기" onClose={() => setAll(false)}>
        <View style={styles.grid}>
          {(choices.includes(value) ? choices : [value, ...choices]).map((k) => swatch(k, 40))}
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  swatch: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.sm },
  more: {
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space['2xl'], paddingBottom: space.md },
});
