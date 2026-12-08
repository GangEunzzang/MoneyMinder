import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type NotifyKey, useAppState } from '@/entities/app/store';
import { requestPermission } from '@/shared/lib/notifications';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  Button,
  IconAward,
  IconBadge,
  IconBell,
  IconChart,
  type IconProps,
  ListRow,
  Note,
  Stack,
  Text,
} from '@/shared/ui';

const ITEMS: {
  key: NotifyKey;
  label: string;
  hint: string;
  Icon: (p: IconProps) => React.ReactElement;
}[] = [
  { key: 'noSpendRemind', label: '무지출 리마인더', hint: '자정 전 오늘의 무지출 확인', Icon: IconBell },
  { key: 'missionDone', label: '미션 달성 축하', hint: '스트릭·배지 달성 순간 알림', Icon: IconAward },
  { key: 'weekly', label: '주간 리포트', hint: '매주 지출 요약 정리', Icon: IconChart },
];

export default function Permission() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const setNotify = useAppState((s) => s.setNotify);

  const allow = async () => {
    ITEMS.forEach((item) => setNotify(item.key, true));
    await requestPermission().catch(() => false);
    router.back();
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack gap="4xl" center style={styles.head}>
          <IconBadge tone="brandSoft" size={64} round="pill">
            <IconBell size={28} color={c.brand} />
          </IconBadge>
          <Stack gap="md" center>
            <Text variant="heading1" weight="bold" color="inkStrong">
              알림을 켜 주세요
            </Text>
            <Text variant="body2Reading" color="inkSoft" style={styles.center}>
              {'무지출 리마인더와 미션 소식을 알려드려요'}
            </Text>
          </Stack>
        </Stack>

        {ITEMS.map((item) => (
          <ListRow
            key={item.key}
            leading={
              <IconBadge>
                <item.Icon size={18} color={c.inkSoft} />
              </IconBadge>
            }
            title={item.label}
            subtitle={item.hint}
          />
        ))}

        <Note>고른 알림만 이 기기에서 보내요. 기기 알림 권한은 「알림 허용하기」에서 물어봐요.</Note>
      </ScrollView>

      <ActionArea>
        <Button label="알림 허용하기" onPress={allow} />
        <Button label="나중에 할게요" variant="secondary" onPress={() => router.back()} />
      </ActionArea>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
  head: { paddingTop: space['7xl'], paddingBottom: space['6xl'] },
  center: { textAlign: 'center' },
});
