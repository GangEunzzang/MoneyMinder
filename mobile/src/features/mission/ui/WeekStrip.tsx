import { useMemo } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';

import { dateFull, KOREAN_WEEKDAYS, won, wonUnit } from '@/shared/lib/format';
import { radius, space, useColors } from '@/shared/theme';
import { IconCheck, NumText, Text } from '@/shared/ui';

import type { WeekCell, WeekView } from '../model/week';

const SWIPE = 40;
const MARK = 16;
/** 칸 폭에 다섯 자리까지만 들어간다. 그 위는 만 단위로 줄인다. */
const SHORTEN_FROM = 100_000;

function cellAmount(expense: number): string {
  return expense >= SHORTEN_FROM ? `-${won(expense / 10000)}만` : `-${won(expense)}`;
}

function cellLabel(cell: WeekCell): string {
  const day = dateFull(cell.date);
  if (cell.state === 'spent') return `${day}, ${wonUnit(cell.expense)} 지출`;
  if (cell.state === 'noSpend') return `${day}, 무지출`;

  return day;
}

/**
 * 한 주 7일을 한 줄로. 날마다 쓴 돈이 보이고 안 쓴 날은 체크가 선다.
 * 주는 옆으로 밀어 넘긴다 — 밀 수 없는 사용자는 각 날의 접근성 동작으로 넘긴다.
 */
export function WeekStrip({
  week,
  onPick,
  onPrev,
  onNext,
}: {
  week: WeekView;
  onPick: (date: string) => void;
  onPrev?: () => void;
  onNext?: () => void;
}) {
  const c = useColors();
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > space.xl && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderRelease: (_, g) => {
          if (g.dx > SWIPE) onPrev?.();
          else if (g.dx < -SWIPE) onNext?.();
        },
      }),
    [onPrev, onNext],
  );
  const actions = [
    ...(onPrev ? [{ name: 'prev', label: '이전 주' }] : []),
    ...(onNext ? [{ name: 'next', label: '다음 주' }] : []),
  ];

  return (
    <View style={styles.wrap} {...pan.panHandlers}>
      {week.cells.map((cell, i) => {
        const off = cell.state === 'outside' || cell.state === 'ahead';

        return (
          <Pressable
            key={cell.date}
            accessibilityRole="button"
            accessibilityLabel={cellLabel(cell)}
            accessibilityState={{ disabled: off, selected: cell.today }}
            accessibilityActions={actions}
            onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'prev' ? onPrev?.() : onNext?.())}
            disabled={off}
            onPress={() => onPick(cell.date)}
            style={[styles.cell, cell.today && { backgroundColor: c.brandSoft }]}
          >
            <Text variant="caption2" weight="medium" color={cell.today ? 'brand' : 'inkMuted'}>
              {KOREAN_WEEKDAYS[i]}
            </Text>
            <NumText variant="label1" weight="bold" color={off ? 'inkFaint' : cell.today ? 'brand' : 'ink'}>
              {cell.day}
            </NumText>
            <View style={styles.foot}>
              {cell.state === 'spent' ? (
                <NumText variant="caption2" color="inkMuted" numberOfLines={1}>
                  {cellAmount(cell.expense)}
                </NumText>
              ) : cell.state === 'noSpend' ? (
                <View style={[styles.mark, { backgroundColor: c.brandFill }]}>
                  <IconCheck size={space.xl} color={c.onColor} />
                </View>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row' },
  cell: {
    flex: 1,
    alignItems: 'center',
    gap: space.xxs,
    paddingVertical: space.md,
    borderRadius: radius.lg,
  },
  foot: { height: MARK, justifyContent: 'center' },
  mark: {
    width: MARK,
    height: MARK,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
