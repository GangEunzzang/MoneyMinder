import { Pressable, StyleSheet, View } from 'react-native';

import { radius, space, useColors } from '../theme';
import { Chip } from './Chip';
import { Row } from './layout';
import { BottomSheet } from './Sheet';
import { Text } from './Text';

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const WEEK = 7;

/** 1~31일 격자. 시트 안에 다른 것과 함께 놓을 때 쓴다. */
export function DayGrid({ value, onPick }: { value: number | null; onPick: (day: number) => void }) {
  const c = useColors();

  return (
    <>
      <View style={styles.days}>
        {DAYS.map((day) => {
          const on = day === value;

          return (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${day}일`}
              onPress={() => onPick(day)}
              style={styles.cell}
            >
              <View style={[styles.day, on && { backgroundColor: c.brandFill }]}>
                <Text variant="body2" weight={on ? 'bold' : 'regular'} color={on ? 'onColor' : 'ink'}>
                  {day}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      <Text variant="label2" color="inkMuted" style={styles.note}>
        29 · 30 · 31일은 그날이 없는 달엔 말일로 봐요
      </Text>
    </>
  );
}

/** 매달 며칠을 고르는 시트. 1~31일 격자, 원하면 맨 위에 「없음」 같은 선택지 하나. */
export function DayPickerSheet({
  visible,
  title,
  value,
  onPick,
  onClose,
  noneLabel,
}: {
  visible: boolean;
  title: string;
  value: number | null;
  onPick: (day: number | null) => void;
  onClose: () => void;
  noneLabel?: string;
}) {
  return (
    <BottomSheet visible={visible} title={title} onClose={onClose}>
      {noneLabel ? (
        <Row style={styles.none}>
          <Chip label={noneLabel} selected={value == null} onPress={() => onPick(null)} />
        </Row>
      ) : null}
      <DayGrid value={value} onPick={onPick} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  none: { paddingTop: space.md, paddingBottom: space.xs },
  days: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: space.md },
  cell: { width: `${100 / WEEK}%`, alignItems: 'center', paddingVertical: space.xs },
  day: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  note: { paddingTop: space.xl },
});
