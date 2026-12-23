import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMissions } from '@/entities/mission/store';
import { toDateKey } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { currentStreak, startOfWeek, weekProgress, usePendingDay } from '@/features/mission';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  AmountText,
  Button,
  ContentBadge,
  IconPartyPopper,
  SectionMessage,
  Spring,
  Stack,
  Text,
  TextButton,
} from '@/shared/ui';

export default function MissionCelebrate() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const transactions = useLedger((s) => s.transactions);
  const pending = usePendingDay();
  const weeklyGoal = useMissions((s) => s.weeklyGoal);
  const unconfirmDay = useMissions((s) => s.unconfirmDay);
  const todayKey = toDateKey(new Date());

  const view = useMemo(() => {
    const today = new Date();

    return {
      streak: currentStreak(transactions, today, pending),
      achieved: weekProgress(transactions, startOfWeek(today), today, pending).achieved,
    };
  }, [transactions, pending]);

  const metGoal = view.achieved >= weeklyGoal;
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={[styles.screen, { backgroundColor: c.surface, paddingTop: insets.top }]}>
      <Stack gap="5xl" center style={styles.hero}>
        <View style={[styles.badge, { backgroundColor: c.brandSoft }]}>
          <IconPartyPopper size={32} color={c.brand} />
        </View>

        <Stack gap="md" center>
          <AmountText value={String(view.streak)} size="title1" color="brand" unit="일째" />
          <Text variant="heading2" weight="bold" color="inkStrong" style={styles.center}>
            무지출 미션 성공!
          </Text>
          <Text variant="label1Reading" color="inkMuted" style={styles.center}>
            {`이번 주 ${view.achieved}일 · 주 목표 ${weeklyGoal}일`}
          </Text>
          {metGoal ? <View style={styles.tag}><ContentBadge label="주 목표 달성" tone="positive" /></View> : null}
        </Stack>
      </Stack>

      <Stack gap="xl" style={styles.note}>
        <SectionMessage title="나중에 지출을 기록해도 괜찮아요" description="오늘 성공 표시만 다시 계산해요" />
        {pending.key == null ? (
          <View style={styles.undo}>
            <TextButton
              label="오늘 확인 되돌리기"
              size="small"
              color="inkMuted"
              onPress={() => {
                unconfirmDay(todayKey);
                leave();
              }}
            />
          </View>
        ) : null}
      </Stack>

      <Spring />

      <Stack gap="md" style={[styles.actions, { paddingBottom: Math.max(insets.bottom, space['3xl']) }]}>
        <Button label="친구에게 자랑하기" onPress={() => router.push('/share')} />
        <Button label="돌아가기" variant="secondary" onPress={leave} />
      </Stack>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  hero: { paddingTop: space['7xl'], paddingHorizontal: screenPadding },
  badge: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
  tag: { alignSelf: 'center' },
  note: { paddingTop: space['5xl'], paddingHorizontal: screenPadding },
  undo: { alignSelf: 'flex-start' },
  actions: { paddingHorizontal: screenPadding, paddingTop: space.xl },
});
