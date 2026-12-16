import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { radius, space, useColors } from '../theme';
import { Button } from './Button';
import { Stack } from './layout';
import { IconWallet, IconWarning } from './solar-icons';
import { Text } from './Text';

/** 폰트와 저장소가 준비되기 전에 보이는 유일한 화면. 커스텀 폰트를 기다리지 않는다. */
export function Splash() {
  const c = useColors();

  return (
    <Stack gap="4xl" center style={[styles.fill, { backgroundColor: c.brandFill }]}>
      <View style={[styles.mark, { backgroundColor: c.onColorSoft }]}>
        <IconWallet size={40} color={c.onColor} />
      </View>
      <Stack gap="md" center>
        <Text variant="title2" weight="bold" color="onColor">
          머니마인더
        </Text>
        <Text variant="label1" color="onColorHigh">
          가계부는 3초처럼, 무지출은 미션처럼
        </Text>
      </Stack>
    </Stack>
  );
}

/** 이보다 빨리 끝나는 기다림에는 표시를 띄우지 않는다. 번쩍였다 사라지면 더 느려 보인다. */
const LOADING_DELAY_MS = 300;

export function Loading({ label = '불러오는 중...' }: { label?: string }) {
  const c = useColors();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setShown(true), LOADING_DELAY_MS);

    return () => clearTimeout(timer);
  }, []);

  if (!shown) return <View style={styles.fill} />;

  return (
    <Stack gap="3xl" center style={styles.fill}>
      <ActivityIndicator color={c.brand} />
      <Text variant="label1" color="inkMuted">
        {label}
      </Text>
    </Stack>
  );
}

export function ErrorState({
  title = '서버에 연결하지 못했어요',
  body = '인터넷 연결을 확인하고\n다시 시도해 주세요',
  actionLabel = '다시 시도',
  onRetry,
}: {
  title?: string;
  body?: string;
  actionLabel?: string;
  onRetry?: () => void;
}) {
  const c = useColors();

  return (
    <Stack gap="5xl" center style={styles.fill}>
      <View style={[styles.badge, { backgroundColor: c.negativeSoft }]}>
        <IconWarning size={28} color={c.negative} />
      </View>
      <Stack gap="xl" center>
        <Text variant="headline1" weight="bold">
          {title}
        </Text>
        <Text variant="body2Reading" color="inkSoft" style={styles.center}>
          {body}
        </Text>
      </Stack>
      {onRetry ? (
        <Button label={actionLabel} variant="outlined" size="medium" onPress={onRetry} />
      ) : null}
    </Stack>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, padding: space['6xl'] },
  mark: {
    width: 80,
    height: 80,
    borderRadius: radius['4xl'],
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
});
