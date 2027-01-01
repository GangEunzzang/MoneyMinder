import { StyleSheet, View } from 'react-native';
import Reanimated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { KOREAN_WEEKDAYS } from '@/shared/lib/format';
import { radius, space, useColors } from '@/shared/theme';
import { IconCheck, Row, Stack, Text } from '@/shared/ui';

export function WeekDots({
  week,
  spent = [],
  todayIndex,
  pending = false,
  animated = false,
}: {
  week: boolean[];
  /** 지출이 있던 날. 무지출을 못 한 지난날을 앞으로 올 날과 나눠 그린다. */
  spent?: boolean[];
  todayIndex: number;
  pending?: boolean;
  /** 채워지는 날이 하나씩 차오른다. 목표를 바꿔 보는 화면에서만 켠다. */
  animated?: boolean;
}) {
  const c = useColors();

  return (
    <Row between>
      {KOREAN_WEEKDAYS.map((label, i) => (
        <Stack key={label} gap="sm" center>
          <Text variant="caption2" weight="medium" color="inkMuted">
            {label}
          </Text>
          <View
            style={[
              styles.dot,
              week[i] && !animated
                ? { backgroundColor: c.brandFill }
                : i === todayIndex
                  ? [styles.today, { borderColor: c.brand }]
                  : spent[i]
                    ? undefined
                    : { backgroundColor: c.fillSoft },
            ]}
          >
            {week[i] && animated ? (
              <Reanimated.View
                entering={FadeIn.duration(200).delay(i * 40)}
                exiting={FadeOut.duration(150)}
                style={[styles.dot, { backgroundColor: c.brandFill }]}
              >
                <IconCheck size={16} color={c.onColor} />
              </Reanimated.View>
            ) : week[i] ? (
              <IconCheck size={16} color={c.onColor} />
            ) : pending && i === todayIndex ? (
              <Text variant="caption1" weight="bold" color="brand">
                ?
              </Text>
            ) : spent[i] ? (
              <View style={[styles.spent, { backgroundColor: c.inkFaint }]} />
            ) : null}
          </View>
        </Stack>
      ))}
    </Row>
  );
}

const styles = StyleSheet.create({
  dot: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  today: { borderWidth: 1.5 },
  spent: { width: space.md, height: space.md, borderRadius: radius.pill },
});
