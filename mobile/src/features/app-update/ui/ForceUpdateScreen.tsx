import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, space, useColors } from '@/shared/theme';
import { ActionArea, Button, IconDownload, Stack, Text } from '@/shared/ui';

type Props = {
  message: string;
  /** 없으면 버튼을 그리지 않는다. 눌러도 갈 곳이 없다. */
  onUpdate?: () => void;
};

/** 닫는 길이 없다. 내비게이터 대신 그려서 뒤로 가기로도 빠져나가지 못한다. */
export function ForceUpdateScreen({ message, onUpdate }: Props) {
  const c = useColors();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.fill, { backgroundColor: c.bg, paddingTop: insets.top }]}>
      <Stack gap="5xl" center style={styles.body}>
        <View style={[styles.badge, { backgroundColor: c.brandSoft }]}>
          <IconDownload size={28} color={c.brand} />
        </View>
        <Stack gap="xl" center>
          <Text variant="headline1" weight="bold" style={styles.center}>
            업데이트가 필요해요
          </Text>
          <Text variant="body2Reading" color="inkSoft" style={styles.center}>
            {message}
          </Text>
        </Stack>
      </Stack>
      <ActionArea>
        {onUpdate ? <Button label="업데이트하기" onPress={onUpdate} /> : null}
        <Text variant="caption1" color="inkMuted" style={styles.center}>
          기록한 내용은 그대로 남아요
        </Text>
      </ActionArea>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  body: { flex: 1, padding: space['6xl'] },
  badge: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
});
