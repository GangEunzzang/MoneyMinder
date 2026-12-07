import { type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { radius, screenPadding, space, useColors } from '../theme';
import { Row, Stack } from './layout';
import { IconCheck } from './solar-icons';
import { Text } from './Text';

/** 달력은 일요일 시작. 주간 미션(월 시작)과 용도가 다르다. */
const HEADS = ['일', '월', '화', '수', '목', '금', '토'] as const;

export type DayCell = {
  /** YYYY-MM-DD */
  key: string;
  day: number;
  /** 이번 달이 아니거나 아직 오지 않은 날. */
  muted?: boolean;
  /** 칠해진 원 안에 들어가는 날. 무지출 성공처럼 "해낸 날". */
  filled?: boolean;
  /** 원 색. filled 일 때만 쓴다. */
  tone?: 'violet' | 'mint';
  /** 날짜 아래 한 줄 (금액 등). */
  note?: string;
};

export function Calendar({
  title,
  cells,
  onPressDay,
  footer,
}: {
  title?: string;
  cells: DayCell[];
  onPressDay?: (key: string) => void;
  footer?: ReactNode;
}) {
  const c = useColors();
  const weeks: DayCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <Stack gap="xl">
      {title ? (
        <Text variant="headline2" weight="bold">
          {title}
        </Text>
      ) : null}

      <Row between>
        {HEADS.map((h, i) => (
          <Stack key={h} center style={styles.cell}>
            <Text variant="caption2" weight="medium" color="inkMuted">
              {h}
            </Text>
          </Stack>
        ))}
      </Row>

      <Stack gap="md">
        {weeks.map((week) => (
          <Row key={week[0]?.key ?? week.length} between>
            {week.map((cell) => (
              <Pressable
                key={cell.key}
                disabled={!onPressDay || cell.muted}
                onPress={() => onPressDay?.(cell.key)}
                style={styles.cell}
              >
                <Stack gap="xxs" center>
                  <View
                    style={[
                      styles.disc,
                      cell.filled
                        ? { backgroundColor: cell.tone === 'mint' ? c.positive : c.brandFill }
                        : null,
                    ]}
                  >
                    <Text
                      variant="label2"
                      weight="medium"
                      color={cell.filled ? 'onColor' : cell.muted ? 'inkFaint' : 'ink'}
                    >
                      {cell.day > 0 ? cell.day : ''}
                    </Text>
                  </View>
                  <Text variant="caption2" color="inkMuted" numberOfLines={1}>
                    {cell.note ?? ' '}
                  </Text>
                </Stack>
              </Pressable>
            ))}
          </Row>
        ))}
      </Stack>

      {footer}
    </Stack>
  );
}

/** 그 달의 1일부터 말일까지, 앞쪽 빈칸을 채워 7의 배수로 맞춘 셀 목록. */
export function monthCells(
  ym: string,
  build: (key: string, day: number) => Omit<DayCell, 'key' | 'day'>,
): DayCell[] {
  const [y, m] = ym.split('-').map(Number);
  const lead = new Date(y, m - 1, 1).getDay();
  const last = new Date(y, m, 0).getDate();
  const cells: DayCell[] = [];

  for (let i = 0; i < lead; i += 1) {
    cells.push({ key: `pad-${i}`, day: 0, muted: true });
  }
  for (let day = 1; day <= last; day += 1) {
    const key = `${ym}-${String(day).padStart(2, '0')}`;
    cells.push({ key, day, ...build(key, day) });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ key: `tail-${cells.length}`, day: 0, muted: true });
  }

  return cells;
}

export type MoneyCell = {
  /** YYYY-MM-DD */
  key: string;
  day: number;
  /** 앞뒤 달에서 끌어온 날. 누를 수 없다. */
  outside?: boolean;
  /** 아직 오지 않은 날. 누를 수 없다. */
  future?: boolean;
  today?: boolean;
  selected?: boolean;
  /** 날짜 옆의 작은 체크. */
  check?: boolean;
  income?: string | null;
  spend?: string | null;
};

const CHECK = space.lg;
const SHRINK = 0.8;

/**
 * 날마다 수입(위) · 지출(아래) 두 줄을 싣는 달력. 좌우 여백을 가진 부모 안에서 화면 끝까지 넓힌다.
 */
export function MoneyCalendar({
  cells,
  onPressDay,
}: {
  cells: MoneyCell[];
  onPressDay?: (key: string) => void;
}) {
  const c = useColors();
  const weeks: MoneyCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <Stack gap="xs" style={styles.bleed}>
      <Row>
        {HEADS.map((h) => (
          <Stack key={h} center style={styles.cell}>
            <Text variant="caption2" weight="medium" color="inkMuted">
              {h}
            </Text>
          </Stack>
        ))}
      </Row>

      <Stack>
        {weeks.map((week) => (
          <Row key={week[0].key}>
            {week.map((cell) => {
              const off = cell.outside || cell.future;

              return (
                <Pressable
                  key={cell.key}
                  disabled={!onPressDay || off}
                  onPress={() => onPressDay?.(cell.key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: cell.selected }}
                  accessibilityLabel={[
                    `${cell.day}일`,
                    cell.income ? `수입 ${cell.income}원` : null,
                    cell.spend ? `지출 ${cell.spend}원` : null,
                    cell.check ? '쓴 돈 없음' : null,
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={[
                    styles.cell,
                    styles.money,
                    cell.selected ? { backgroundColor: c.brandSoft } : null,
                  ]}
                >
                  <View>
                    <Text
                      variant="label2"
                      weight={cell.today ? 'bold' : 'medium'}
                      color={cell.today ? 'brand' : off ? 'inkFaint' : 'ink'}
                    >
                      {cell.day}
                    </Text>
                    {cell.check ? (
                      <View style={styles.check}>
                        <IconCheck size={CHECK} color={c.brand} />
                      </View>
                    ) : null}
                  </View>
                  <Stack gap="xxs" style={styles.amounts}>
                    {/* 금액은 줄이지 않고 한 줄에 다 보여야 한다. 7~8자리만 글자를 줄여 맞춘다. */}
                    <Text
                      variant="caption2"
                      color={cell.income ? 'positive' : 'inkMuted'}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={SHRINK}
                      style={styles.amount}
                    >
                      {cell.income ?? cell.spend ?? ' '}
                    </Text>
                    <Text
                      variant="caption2"
                      color="inkMuted"
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={SHRINK}
                      style={styles.amount}
                    >
                      {cell.income ? (cell.spend ?? ' ') : ' '}
                    </Text>
                  </Stack>
                </Pressable>
              );
            })}
          </Row>
        ))}
      </Stack>
    </Stack>
  );
}

const styles = StyleSheet.create({
  cell: { flex: 1, alignItems: 'center' },
  bleed: { marginHorizontal: space.xl - screenPadding },
  money: { paddingVertical: space.md, borderRadius: radius.md },
  check: { position: 'absolute', right: -(CHECK + space.xxs), top: space.xs },
  amounts: { alignSelf: 'stretch', paddingTop: space.xs, paddingHorizontal: space.xxs },
  amount: { textAlign: 'center' },
  disc: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
