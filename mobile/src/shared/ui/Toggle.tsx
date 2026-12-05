import { Pressable, StyleSheet, View } from 'react-native';

import { radius, space, useColors } from '../theme';
import { Row, Stack } from './layout';
import { Text } from './Text';

export function Toggle({ on, onChange }: { on: boolean; onChange?: (next: boolean) => void }) {
  const c = useColors();

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      onPress={() => onChange?.(!on)}
      style={[
        styles.track,
        { backgroundColor: on ? c.brandFill : c.fillStrong, alignItems: on ? 'flex-end' : 'flex-start' },
      ]}
    >
      <View style={[styles.thumb, { backgroundColor: c.onColor }]} />
    </Pressable>
  );
}

export function ToggleRow({
  label,
  hint,
  on,
  onChange,
  divider,
}: {
  label: string;
  hint?: string;
  on: boolean;
  onChange?: (next: boolean) => void;
  divider?: boolean;
}) {
  return (
    <Row gap="xl" py="xl" divider={divider}>
      <Stack style={styles.mid}>
        <Text variant="body2" weight="medium">
          {label}
        </Text>
        {hint ? (
          <Text variant="label2" color="inkMuted">
            {hint}
          </Text>
        ) : null}
      </Stack>
      <Toggle on={on} onChange={onChange} />
    </Row>
  );
}

const styles = StyleSheet.create({
  track: { width: 52, height: 32, padding: space.xs, borderRadius: radius.pill, justifyContent: 'center' },
  thumb: { width: 24, height: 24, borderRadius: radius.pill },
  mid: { flex: 1, minWidth: 0 },
});
