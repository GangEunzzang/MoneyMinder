import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { radius, space, useColors } from '../theme';
import { Button } from './Button';
import { Stack } from './layout';
import { Text } from './Text';

type Props = {
  icon?: ReactNode;
  title: string;
  /** 왜 비어 있는지가 아니라, 채우면 뭐가 좋은지를 쓴다. */
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  /** 다른 내용 사이에 끼어드는 자리. 세로 여백을 줄인다. */
  inline?: boolean;
};

export function EmptyState({ icon, title, body, actionLabel, onAction, inline }: Props) {
  const c = useColors();

  return (
    <Stack gap="5xl" center style={[styles.wrap, inline ? styles.compact : styles.normal]}>
      {icon ? <View style={[styles.icon, { backgroundColor: c.fill }]}>{icon}</View> : null}
      <Stack gap="xl" center>
        <Text variant="headline1" weight="bold" style={styles.center}>
          {title}
        </Text>
        <Text variant="body2Reading" color="inkSoft" style={styles.center}>
          {body}
        </Text>
      </Stack>
      {actionLabel ? (
        <Button label={actionLabel} variant="outlined" size="medium" onPress={onAction} />
      ) : null}
    </Stack>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', paddingHorizontal: space['4xl'] },
  normal: { paddingVertical: space['7xl'] },
  compact: { paddingVertical: space['6xl'] },
  icon: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
});
