import { addHexOpacity } from '@montage-ui/theme';
import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet } from 'react-native';

import { radius, space, useColors } from '../theme';
import { Button } from './Button';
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

const FROM_SCALE = 0.94;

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
  const [scale] = useState(() => new Animated.Value(FROM_SCALE));

  useEffect(() => {
    if (!visible) return;

    scale.setValue(FROM_SCALE);
    Animated.timing(scale, {
      toValue: 1,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [visible, scale]);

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
        <Animated.View style={[styles.frame, { transform: [{ scale }] }]}>
          <Pressable
            accessibilityViewIsModal
            style={[styles.alert, { backgroundColor: c.surface }]}
            onPress={() => {}}
          >
            <Stack gap="md" style={styles.content}>
              <Text variant="headline1" weight="bold" color="inkStrong" style={styles.centered}>
                {title}
              </Text>
              <Text variant="body2Reading" color="inkSoft" style={styles.centered}>
                {message}
              </Text>
            </Stack>
            <Row gap="md">
              <Button label={cancelLabel} variant="secondary" style={styles.action} onPress={onCancel} />
              <Button
                label={confirmLabel}
                variant={tone === 'danger' ? 'negative' : 'primary'}
                style={styles.action}
                onPress={onConfirm}
              />
            </Row>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dimmer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space['5xl'] },
  frame: { alignSelf: 'stretch', alignItems: 'center' },
  alert: {
    alignSelf: 'stretch',
    maxWidth: 400,
    borderRadius: radius['4xl'],
    padding: space['4xl'],
    gap: space['4xl'],
  },
  content: { paddingTop: space.md, paddingHorizontal: space.xs },
  centered: { textAlign: 'center' },
  action: { flex: 1 },
});
