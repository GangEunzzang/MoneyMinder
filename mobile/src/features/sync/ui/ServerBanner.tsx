import { StyleSheet, View } from 'react-native';

import { useSession } from '@/entities/session/store';
import { DEMO } from '@/shared/lib/api';
import { radius, space, useColors } from '@/shared/theme';
import { Text } from '@/shared/ui';

const DEV_LABEL = {
  idle: '서버 확인 전',
  connecting: '서버에 연결하는 중',
  connected: '서버 연결됨',
} as const;

/** 서버 없이도 로컬 데이터로 그려진다. 끊겼을 때만 사용자에게 알리고, 나머지 상태는 개발 중에만 보인다. */
export function ServerBanner() {
  const c = useColors();
  const status = useSession((s) => s.status);

  if (DEMO || (status !== 'offline' && !__DEV__)) return null;

  const offline = status === 'offline';
  const tone = offline ? c.cautionSoft : status === 'connected' ? c.positiveSoft : c.fillSoft;
  const dot = offline ? c.caution : status === 'connected' ? c.positive : c.inkMuted;

  return (
    <View style={[styles.wrap, { backgroundColor: tone }]}>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <Text variant="label2" color="inkSoft" numberOfLines={2} style={styles.text}>
        {offline ? '서버에 연결하지 못했어요. 기기에 저장된 내용을 보여드려요' : DEV_LABEL[status]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.xl,
    borderRadius: radius.lg,
    marginBottom: space.xl,
  },
  dot: { width: 6, height: 6, borderRadius: radius.pill },
  text: { flex: 1 },
});
