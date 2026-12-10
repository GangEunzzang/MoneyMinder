import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { radius, useColors } from '../theme';
import { IconButton } from './Button';
import { Row, Stack } from './layout';
import { IconChevronLeft, IconChevronRight } from './solar-icons';
import { NumText, Text } from './Text';

const HEADS = ['월', '화', '수', '목', '금', '토', '일'] as const;

const pad = (n: number) => String(n).padStart(2, '0');
const keyOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/** 날짜 하나를 고르는 달력. max 이후 날은 고를 수 없다. */
export function DateGrid({
  value,
  onChange,
  max,
}: {
  value: string;
  onChange: (dateKey: string) => void;
  max?: string;
}) {
  const c = useColors();
  const [cursor, setCursor] = useState(() => {
    const [y, m] = value.split('-').map(Number);

    return { y, m: m - 1 };
  });

  const first = new Date(cursor.y, cursor.m, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);

  const shift = (by: number) => {
    const d = new Date(cursor.y, cursor.m + by, 1);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
  };
  const nextBlocked = max != null && `${cursor.y}-${pad(cursor.m + 1)}` >= max.slice(0, 7);

  return (
    <Stack gap="md">
      <Row between>
        <IconButton label="이전 달" onPress={() => shift(-1)}>
          <IconChevronLeft size={22} color={c.ink} />
        </IconButton>
        <Text variant="body1" weight="bold">
          {`${cursor.y}년 ${cursor.m + 1}월`}
        </Text>
        <IconButton label="다음 달" onPress={nextBlocked ? undefined : () => shift(1)}>
          <IconChevronRight size={22} color={nextBlocked ? c.inkFaint : c.ink} />
        </IconButton>
      </Row>
      <Row>
        {HEADS.map((h) => (
          <Text key={h} variant="caption1" weight="medium" color="inkMuted" style={styles.head}>
            {h}
          </Text>
        ))}
      </Row>
      <View style={styles.grid}>
        {cells.map((d, i) => {
          if (d == null) return <View key={`e${i}`} style={styles.cell} />;
          const key = keyOf(cursor.y, cursor.m, d);
          const selected = key === value;
          const disabled = max != null && key > max;

          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={`${cursor.m + 1}월 ${d}일`}
              accessibilityState={{ selected, disabled }}
              disabled={disabled}
              onPress={() => onChange(key)}
              style={styles.cell}
            >
              <View style={[styles.day, selected && { backgroundColor: c.brandFill }]}>
                <NumText
                  variant="body2"
                  weight={selected ? 'bold' : 'regular'}
                  color={selected ? 'onColor' : disabled ? 'inkFaint' : 'ink'}
                >
                  {d}
                </NumText>
              </View>
            </Pressable>
          );
        })}
      </View>
    </Stack>
  );
}

const styles = StyleSheet.create({
  head: { flex: 1, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' },
  day: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
