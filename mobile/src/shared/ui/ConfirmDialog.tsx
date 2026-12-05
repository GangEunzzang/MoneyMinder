import { addHexOpacity } from '@montage-ui/theme';
import { Modal, Pressable, StyleSheet } from 'react-native';

import { radius, space, useColors } from '../theme';
import { TextButton } from './Button';
import { Row, Stack } from './layout';
import { Text } from './Text';

type Props = {
  visible: boolean;
  title: string;
  message: string;
  cancelLabel?: string;
  confirmLabel: string;
  tone?: 'danger' | 'primary';
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmDialog({
  visible,
  title,
  message,
  cancelLabel = '취소',
  confirmLabel,
  tone = 'danger',
  onCancel,
  onConfirm,
}: Props) {
  const c = useColors();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <Pressable
        style={[styles.dimmer, { backgroundColor: addHexOpacity(c.dimmer, 0.43) }]}
        onPress={onCancel}
      >
        <Pressable style={[styles.alert, { backgroundColor: c.surface }]} onPress={() => {}}>
          <Stack gap="sm" style={styles.content}>
            <Text variant="headline1" weight="bold">
              {title}
            </Text>
            <Text variant="body2" color="inkMuted">
              {message}
            </Text>
          </Stack>
          <Row gap="5xl" style={styles.actions}>
            <TextButton label={cancelLabel} color="inkMuted" onPress={onCancel} />
            <TextButton
              label={confirmLabel}
              color={tone === 'danger' ? 'negative' : 'brand'}
              onPress={onConfirm}
            />
          </Row>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dimmer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space['4xl'] },
  alert: { alignSelf: 'stretch', maxWidth: 400, borderRadius: radius.lg },
  content: { padding: space['4xl'] },
  actions: {
    justifyContent: 'flex-end',
    paddingHorizontal: space['4xl'],
    paddingBottom: space.xl,
  },
});
