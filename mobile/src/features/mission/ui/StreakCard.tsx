import { useColors } from '@/shared/theme';
import { Button, IconCheck, SectionHeader, Stack } from '@/shared/ui';

import { WeekDots } from './WeekDots';

type Props = {
  streak: number;
  longest: number;
  /** 월~일 달성 여부. */
  week: boolean[];
  todayIndex: number;
  onVerify?: () => void;
};

export function StreakCard({ streak, longest, week, todayIndex, onVerify }: Props) {
  const c = useColors();

  return (
    <Stack gap="3xl">
      <SectionHeader title={`연속 무지출 ${streak}일째`} meta={`최장 ${longest}일`} first />
      <WeekDots week={week} todayIndex={todayIndex} />
      {onVerify ? (
        <Button
          label="오늘 무지출 인증하기"
          variant="outlined"
          size="medium"
          icon={<IconCheck size={18} color={c.ink} />}
          onPress={onVerify}
        />
      ) : null}
    </Stack>
  );
}
