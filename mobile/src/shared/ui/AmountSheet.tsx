import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { won } from '../lib/format';
import { space } from '../theme';
import { Button } from './Button';
import { Keypad } from './Keypad';
import { Stack } from './layout';
import { BottomSheet } from './Sheet';
import { AmountText, Text } from './Text';

/** 금액 하나를 숫자판으로 받는 시트. 열 때마다 지금 값에서 시작한다. */
export function AmountSheet({
  visible,
  title,
  value,
  hint,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  value: number;
  hint?: string;
  onClose: () => void;
  onConfirm: (next: number) => void;
}) {
  const [draft, setDraft] = useState(value > 0 ? String(value) : '');
  const [opened, setOpened] = useState(false);
  if (visible && !opened) {
    setOpened(true);
    setDraft(value > 0 ? String(value) : '');
  }
  if (!visible && opened) setOpened(false);
  const n = Number(draft) || 0;

  return (
    <BottomSheet visible={visible} title={title} onClose={onClose}>
      <Stack gap="xs" style={styles.amount}>
        <AmountText value={n > 0 ? won(n) : '0'} size="title3" color={n > 0 ? 'ink' : 'inkFaint'} />
        {hint ? (
          <Text variant="label2" color="inkMuted">
            {hint}
          </Text>
        ) : null}
      </Stack>
      <Keypad value={draft} onChange={setDraft} />
      <Button label="확인" style={styles.cta} onPress={() => onConfirm(n)} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  amount: { paddingVertical: space['3xl'] },
  cta: { marginTop: space.xl },
});
