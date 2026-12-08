import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { wonShort } from '@/shared/lib/format';
import { space, useColors } from '@/shared/theme';
import { NumText, Row, Text } from '@/shared/ui';

import type { BurnPoint } from '../model/budgetView';

const H = 140;
const PAD = 6;
const LABEL_W = 92;

/**
 * 한 달 동안 줄어드는 남은 돈. 점선은 매일 똑같이 썼을 때, 실선은 실제.
 * 오늘 점과 점선 사이 간격이 곧 「계획보다 빨라요」의 이유다.
 */
export function BurnDownChart({
  budget,
  points,
  days,
  today,
  month,
}: {
  budget: number;
  points: readonly BurnPoint[];
  days: number;
  /** 이번 달이면 오늘 날짜, 지난 달이면 null. */
  today: number | null;
  /** 축 아래 「12/1」 「12/31」 */
  month: number;
}) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const lowest = Math.min(0, ...points.map((p) => p.left));
  const span = budget - lowest || 1;
  const x = (day: number) => PAD + (day / days) * (width - PAD * 2);
  const y = (v: number) => PAD + ((budget - v) / span) * (H - PAD * 2);
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.day)},${y(p.left)}`).join(' ');
  const last = points[points.length - 1];
  const over = last.left < 0;
  const planAtToday = today != null ? budget * (1 - today / days) : null;
  const dotX = x(last.day);
  const labelLeft = Math.min(Math.max(0, dotX - LABEL_W / 2), Math.max(0, width - LABEL_W));

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityLabel={`남은 돈 그래프. ${today != null ? `오늘 ${wonShort(last.left)}` : `말일 ${wonShort(last.left)}`}${planAtToday != null ? `, 계획 ${wonShort(planAtToday)}` : ''}`}
    >
      {width > 0 ? (
        <View>
          <Svg width={width} height={H}>
            <Line x1={0} y1={y(0)} x2={width} y2={y(0)} stroke={c.line} strokeWidth={1} />
            <Line
              x1={x(0)}
              y1={y(budget)}
              x2={x(days)}
              y2={y(0)}
              stroke={c.inkFaint}
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />
            <Path d={path} stroke={over ? c.negative : c.brand} strokeWidth={2.5} fill="none" />
            {planAtToday != null && today != null ? (
              <Line
                x1={dotX}
                y1={y(planAtToday)}
                x2={dotX}
                y2={y(last.left)}
                stroke={c.inkFaint}
                strokeWidth={1}
                strokeDasharray="2 3"
              />
            ) : null}
            {today != null ? (
              <Circle cx={dotX} cy={y(last.left)} r={5} fill={over ? c.negative : c.brand} />
            ) : null}
          </Svg>
          {today != null ? (
            <View
              pointerEvents="none"
              style={[styles.dotLabel, { left: labelLeft, top: y(last.left) + space.md }]}
            >
              <NumText
                variant="caption1"
                weight="bold"
                color={over ? 'negative' : 'brand'}
                style={styles.center}
              >
                오늘 {last.left < 0 ? '-' : ''}
                {wonShort(last.left)}
              </NumText>
            </View>
          ) : null}
          {planAtToday != null && today != null ? (
            <View
              pointerEvents="none"
              style={[
                styles.dotLabel,
                {
                  left: Math.min(dotX + space.sm, Math.max(0, width - LABEL_W)),
                  top: Math.max(0, y(planAtToday) - space['4xl']),
                },
              ]}
            >
              <NumText variant="caption1" color="inkMuted">
                계획 {wonShort(planAtToday)}
              </NumText>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.blank} />
      )}
      <Row between style={styles.axis}>
        <Text variant="caption1" color="inkMuted">
          {month}/1
        </Text>
        <Text variant="caption1" color="inkMuted">
          {month}/{days}
        </Text>
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  blank: { height: H },
  axis: { paddingTop: space.sm },
  dotLabel: { position: 'absolute', width: LABEL_W },
  center: { textAlign: 'center' },
});
