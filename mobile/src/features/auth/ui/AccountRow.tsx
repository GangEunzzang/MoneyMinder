import { Pressable, StyleSheet, View } from 'react-native';

import type { Account } from '@/entities/session/store';
import { radius, space, useColors } from '@/shared/theme';
import { IconChevronRight, IconPersonFill, Row, Stack, Text } from '@/shared/ui';

import { accountRowText } from './accountRowText';

/** 게스트에게만 보이는 로그인 문. */
export function AccountRow({ account, onLogin }: { account: Account; onLogin: () => void }) {
  const c = useColors();
  const text = accountRowText(account);

  if (!text) return null;

  return (
    <Pressable
      onPress={onLogin}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, { backgroundColor: c.fill }, pressed ? styles.pressed : null]}
    >
      <Row gap="md">
        <View style={[styles.badge, { backgroundColor: c.surface }]}>
          <IconPersonFill size={20} color={c.inkFaint} />
        </View>
        <Stack style={styles.text}>
          <Text variant="label1" weight="bold" color="inkStrong">
            {text.title}
          </Text>
          <Text variant="caption1" color="inkMuted">
            {text.subtitle}
          </Text>
        </Stack>
        <IconChevronRight size={16} color={c.inkFaint} />
      </Row>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { borderRadius: radius.xl, padding: space.xl, marginBottom: space.md },
  pressed: { opacity: 0.85 },
  badge: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, minWidth: 0 },
});
