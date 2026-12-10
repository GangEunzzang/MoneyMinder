import { StyleSheet, View } from 'react-native';

import { KOREAN_WEEKDAYS } from '@/shared/lib/format';
import { radius, useColors } from '@/shared/theme';
import { IconCheck, Row, Stack, Text } from '@/shared/ui';

export function WeekDots({
  week,
  todayIndex,
  pending = false,
}: {
  week: boolean[];
  todayIndex: number;
  pending?: boolean;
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
              week[i]
                ? { backgroundColor: c.brandFill }
                : i === todayIndex
                  ? [styles.today, { borderColor: c.brand }]
                  : { backgroundColor: c.fillStrong },
            ]}
          >
            {week[i] ? (
              <IconCheck size={16} color={c.onColor} />
            ) : pending && i === todayIndex ? (
              <Text variant="caption1" weight="bold" color="brand">
                ?
              </Text>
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
});
