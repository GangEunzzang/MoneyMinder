import { StyleSheet } from 'react-native';

import { useColors } from '@/shared/theme';
import { IconFlame, Row, Text } from '@/shared/ui';

/** 0일은 숫자 대신 다음에 할 일을 말한다. */
export function StreakTitle({
  streak,
  longest,
  spentToday,
}: {
  streak: number;
  longest: number;
  spentToday: boolean;
}) {
  const c = useColors();

  return (
    <Row gap="md">
      <IconFlame size={24} color={c.brand} />
      {streak > 0 ? (
        <Text variant="headline2" weight="bold" color="inkStrong" style={styles.fill}>
          무지출{' '}
          <Text variant="headline2" weight="bold" color="brand">
            {streak}일째
          </Text>
        </Text>
      ) : (
        <Text variant="headline2" weight="bold" color="inkStrong" style={styles.fill}>
          {spentToday ? '내일' : '오늘'} 무지출이면{' '}
          <Text variant="headline2" weight="bold" color="brand">
            1일째
          </Text>
          예요
        </Text>
      )}
      {longest > 0 ? (
        <Text variant="label1" color="inkMuted">
          최장 {longest}일
        </Text>
      ) : null}
    </Row>
  );
}

export function streakLabel(streak: number, longest: number, spentToday: boolean): string {
  const head = streak > 0 ? `무지출 ${streak}일째` : `${spentToday ? '내일' : '오늘'} 무지출이면 1일째예요`;

  return longest > 0 ? `${head}, 최장 ${longest}일` : head;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
