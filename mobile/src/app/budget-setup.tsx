import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppState } from '@/entities/app/store';
import { useLedger } from '@/entities/transaction/store';
import { won } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  AmountText,
  Button,
  Chip,
  Keypad,
  Note,
  Row,
  ScreenHeader,
  Spring,
  Stack,
  Text,
} from '@/shared/ui';

const PRESETS = [500_000, 800_000, 1_000_000, 1_200_000, 1_500_000, 2_000_000];

function daysInThisMonth(): number {
  const now = new Date();

  return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
}

export default function BudgetSetup() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const setBudget = useLedger((s) => s.setBudget);
  const budget = useLedger((s) => s.budget);
  const onboarded = useAppState((s) => s.onboarded);
  const complete = useAppState((s) => s.complete);
  // 온보딩 중이면 기본값에서 시작하고, 설정에서 들어왔으면 지금 예산을 보여준다.
  const [amount, setAmount] = useState(() => String(onboarded ? budget : 1_200_000));

  const parsed = Number(amount);
  const canSave = Number.isSafeInteger(parsed) && parsed > 0;

  const start = () => {
    if (!canSave) return;
    setBudget(parsed);

    // 온보딩의 마지막 단계일 때만 홈으로 넘긴다. 설정에서 들어왔으면 왔던 자리로 돌아간다.
    if (onboarded) {
      router.back();

      return;
    }
    complete();
    router.replace('/');
  };

  return (
    <View style={[styles.screen, { backgroundColor: c.bg, paddingTop: onboarded ? 0 : insets.top }]}>
      {onboarded ? (
        <ScreenHeader title="예산 편집" />
      ) : (
        <Stack gap="xs" style={styles.head}>
          <Text variant="heading1" weight="bold" color="inkStrong">
            한 달 예산을 정해볼까요?
          </Text>
          <Text variant="body2" color="inkMuted">
            무지출 미션과 지출 관리의 기준이 돼요
          </Text>
        </Stack>
      )}

      <Stack gap="xs" style={styles.amount}>
        <Text variant="label1" weight="medium" color="inkMuted">
          한 달 예산
        </Text>
        <AmountText
          value={canSave ? won(parsed) : '0'}
          size="title3"
          color={canSave ? 'ink' : 'inkFaint'}
        />
        {canSave ? (
          <Text variant="label2" color="inkMuted">
            하루 평균 {won(Math.round(parsed / daysInThisMonth()))}원까지 쓸 수 있어요
          </Text>
        ) : null}
      </Stack>

      <View style={styles.padded}>
        <Row gap="md" style={styles.presets}>
          {PRESETS.map((value) => (
            <Chip
              key={value}
              label={`${value / 10_000}만원`}
              selected={value === parsed}
              onPress={() => setAmount(String(value))}
            />
          ))}
        </Row>
        <Note>카테고리별 예산은 나중에 설정할 수 있어요</Note>
      </View>

      <Spring />

      <Keypad value={amount} onChange={setAmount} />

      <ActionArea>
        <Button label={onboarded ? '저장하기' : '시작하기'} muted={!canSave} onPress={start} />
      </ActionArea>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  head: { paddingHorizontal: screenPadding, paddingTop: space['5xl'] },
  amount: { paddingVertical: space['5xl'], paddingHorizontal: screenPadding },
  padded: { paddingHorizontal: screenPadding },
  presets: { flexWrap: 'wrap' },
});
