import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { useMissions } from '@/entities/mission/store';
import { space } from '@/shared/theme';
import { BottomSheet, Button, Chip, Row, Stack } from '@/shared/ui';

/** 저녁 시간을 먼저 보여 주고, 다른 시간은 「다른 시간」에서 24시간 모두 고른다. */
const HOUR_SUGGEST = [19, 20, 21, 22, 23];
const HOUR_ALL = Array.from({ length: 24 }, (_, i) => i);

export function hourLabel(h: number): string {
  return h < 12 ? `오전 ${h}:00` : `오후 ${h === 12 ? 12 : h - 12}:00`;
}

export function RemindHourSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const remindHour = useMissions((s) => s.remindHour);
  const configure = useMissions((s) => s.configure);
  const [allHours, setAllHours] = useState(false);

  const close = () => {
    setAllHours(false);
    onClose();
  };

  return (
    <BottomSheet visible={visible} title="언제 알려드릴까요?" onClose={close}>
      <Stack gap="5xl" style={styles.sheet}>
        <Row gap="md" style={styles.wrap}>
          {(allHours ? HOUR_ALL : [...new Set([...HOUR_SUGGEST, remindHour])].sort((a, b) => a - b)).map((v) => (
            <Chip key={v} label={hourLabel(v)} selected={v === remindHour} onPress={() => configure({ remindHour: v })} />
          ))}
          {allHours ? null : <Chip label="다른 시간" onPress={() => setAllHours(true)} />}
        </Row>
        <Button label="확인" onPress={close} />
      </Stack>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingTop: space.md },
  wrap: { flexWrap: 'wrap', rowGap: space.md },
});
