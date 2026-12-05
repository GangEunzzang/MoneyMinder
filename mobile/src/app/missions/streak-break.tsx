import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLedger } from '@/entities/transaction/store';
import { isNoSpendDay } from '@/features/mission';
import { toDateKey } from '@/shared/lib/format';
import { useColors } from '@/shared/theme';
import { ActionArea, Button, EmptyState, IconFlame } from '@/shared/ui';

export default function StreakBreak() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const transactions = useLedger((s) => s.transactions);

  const yesterday = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);

    return { key: toDateKey(d), quiet: isNoSpendDay(transactions, toDateKey(d)) };
  }, [transactions]);

  return (
    <>
      <View style={[styles.body, { paddingTop: insets.top }]}>
        <EmptyState
          icon={<IconFlame size={28} color={c.inkMuted} />}
          title="무지출 스트릭이 끊겼어요"
          body={
            yesterday.quiet
              ? '오늘 지출이 있었어요\n괜찮아요, 내일부터 다시 시작하면 돼요'
              : '어제 지출이 있었어요\n괜찮아요, 오늘부터 다시 시작하면 돼요'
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
