import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLedger } from '@/entities/transaction/store';
import { isNoSpendDay, startOfWeek, weekProgress, usePendingDay } from '@/features/mission';
import { useMissions } from '@/entities/mission/store';
import { toDateKey } from '@/shared/lib/format';
import { useColors } from '@/shared/theme';
import { ActionArea, Button, EmptyState, IconFlame } from '@/shared/ui';

export default function StreakBreak() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const transactions = useLedger((s) => s.transactions);
  const pending = usePendingDay();

  const weeklyGoal = useMissions((s) => s.weeklyGoal);
  // 끊긴 건 연속 기록뿐이다. 이번 주에 채운 날은 그대로 남는다는 걸 같이 말한다.
  const week = useMemo(() => weekProgress(transactions, startOfWeek(new Date()), new Date(), pending).achieved, [transactions, pending]);

  const yesterday = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);

    return { key: toDateKey(d), quiet: isNoSpendDay(transactions, toDateKey(d), pending) };
  }, [transactions, pending]);

  return (
    <>
      <View style={[styles.body, { paddingTop: insets.top }]}>
        <EmptyState
          icon={<IconFlame size={28} color={c.inkMuted} />}
          title="무지출 스트릭이 끊겼어요"
          body={
            `${yesterday.quiet ? '오늘' : '어제'} 지출이 있었어요\n이번 주 무지출 ${week}일은 그대로 · 주 목표 ${weeklyGoal}일`
          }
        />
      </View>

      <ActionArea>
        <Button
          label="다시 도전하기"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/mission'))}
        />
        <Button
          label="다음에 할게요"
          variant="secondary"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      </ActionArea>
    </>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
});
