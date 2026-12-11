import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type NotifyKey, useAppState } from '@/entities/app/store';
import { useMissions } from '@/entities/mission/store';
import { useRecurring } from '@/entities/recurring/store';
import { hourLabel } from '@/features/mission';
import { wonUnit } from '@/shared/lib/format';
import { requestPermission } from '@/shared/lib/notifications';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  Button,
  IconBadge,
  IconBell,
  IconChart,
  type IconProps,
  IconRepeat,
  ListRow,
  Note,
  Stack,
  Text,
} from '@/shared/ui';

const KEYS: NotifyKey[] = ['noSpendRemind', 'missionDone', 'weekly'];

type Preview = { title: string; body: string; when: string; Icon: (p: IconProps) => React.ReactElement };

export default function Permission() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const setNotify = useAppState((s) => s.setNotify);
  const remindHour = useMissions((s) => s.remindHour);
  const recurring = useRecurring((s) => s.items.find((r) => r.remindBeforeDays > 0));

  const bill = recurring ?? { name: 'SKT 통신비', amount: 55_000, remindBeforeDays: 3 };
  const previews: Preview[] = [
    {
      title: '오늘 기록을 남겨 주세요',
      body: '무지출 확인 알림',
      when: hourLabel(remindHour),
      Icon: IconBell,
    },
    {
      title: `${bill.name} 결제가 다가와요`,
      body: `결제 ${bill.remindBeforeDays}일 전 · ${wonUnit(bill.amount)}`,
      when: '오전 9:00',
      Icon: IconRepeat,
    },
    { title: '지난주 소비 리포트', body: '주간 리포트', when: '월요일 오전 9:00', Icon: IconChart },
  ];

  const allow = async () => {
    KEYS.forEach((key) => setNotify(key, true));
    await requestPermission().catch(() => false);
    router.back();
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack gap="3xl" style={styles.head}>
          <IconBadge tone="brandFill" size={56} round="2xl">
            <IconBell size={28} color={c.onColor} />
          </IconBadge>
          <Stack gap="md">
            <Text variant="title3" weight="bold" color="inkStrong">
              {'놓치기 쉬운 일만\n제때 알려드려요'}
            </Text>
            <Text variant="body2" color="inkMuted">
              무지출 확인 · 다가오는 결제일 · 지난주 리포트
            </Text>
          </Stack>
        </Stack>

        <View>
          {previews.map((item) => (
            <ListRow
              key={item.title}
              leading={
                <IconBadge tone="brandSoft" round="pill">
                  <item.Icon size={18} color={c.brand} />
                </IconBadge>
              }
              title={item.title}
              subtitle={`${item.when} · ${item.body}`}
            />
          ))}
        </View>

        <Note>알림 없이도 모든 기능을 쓸 수 있어요 · 종류와 시간은 설정에서 바꿔요</Note>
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
  head: { paddingTop: space['6xl'], paddingBottom: space['5xl'] },
});
