import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { StyleSheet, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMissions } from '@/entities/mission/store';
import { useLedger } from '@/entities/transaction/store';
import { currentStreak, startOfWeek, weekProgress } from '@/features/mission';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import { AmountText, Button, IconPartyPopper, Spring, Stack, Text } from '@/shared/ui';

export default function MissionCelebrate() {
  const c = useColors();
  // 밤에 가장 밝은 화면이 뜨지 않게 다크에서는 바탕을 어둡게 두고 파랑은 포인트로만 쓴다.
  const dark = useColorScheme() === 'dark';
  const insets = useSafeAreaInsets();
  const transactions = useLedger((s) => s.transactions);
  const weeklyGoal = useMissions((s) => s.weeklyGoal);

  const view = useMemo(() => {
    const today = new Date();

    return {
      streak: currentStreak(transactions, today),
      achieved: weekProgress(transactions, startOfWeek(today), today).achieved,
    };
  }, [transactions]);

  const metGoal = view.achieved >= weeklyGoal;

  return (
    <View
      style={[styles.screen, { backgroundColor: dark ? c.bg : c.brand, paddingTop: insets.top }]}
    >
      <StatusBar style="light" />

      <Stack gap="5xl" center style={styles.hero}>
        <View style={[styles.badge, { backgroundColor: dark ? c.brandSoft : c.onColorSoft }]}>
          <IconPartyPopper size={32} color={dark ? c.brand : c.onColor} />
        </View>

        <Stack gap="md" center>
          <AmountText
            value={String(view.streak)}
            size="title1"
            color={dark ? 'brand' : 'onColor'}
            unit="일째"
          />
          <Text
            variant="heading2"
            weight="bold"
            color={dark ? 'inkStrong' : 'onColor'}
            style={styles.center}
          >
            무지출 미션 성공!
          </Text>
          <Text
            variant="label1Reading"
            color={dark ? 'inkMuted' : 'onColorHigh'}
            style={styles.center}
          >
            {metGoal
              ? `이번 주 목표 ${weeklyGoal}일을 채웠어요`
              : `이번 주 ${view.achieved}일째 무지출이에요\n목표까지 ${weeklyGoal - view.achieved}일 남았어요`}
          </Text>
        </Stack>
      </Stack>

      <Spring />

      <Stack
        gap="md"
        style={[styles.actions, { paddingBottom: Math.max(insets.bottom, space['3xl']) }]}
      >
        <Button
          label="친구에게 자랑하기"
          variant="secondary"
          labelColor={dark ? 'onColor' : 'brand'}
          style={[styles.action, { backgroundColor: dark ? c.brand : c.onColor }]}
          onPress={() => router.push('/share')}
        />
        <Button
          label="홈으로 돌아가기"
          variant="secondary"
          labelColor={dark ? 'ink' : 'onColor'}
          style={[styles.action, { backgroundColor: dark ? c.fill : c.onColorSoft }]}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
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
  actions: { paddingHorizontal: screenPadding, paddingTop: space.xl },
  action: { alignSelf: 'stretch' },
});
