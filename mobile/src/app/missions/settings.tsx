import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { useAppState } from '@/entities/app/store';
import { useMissions } from '@/entities/mission/store';
import { screenPadding, space } from '@/shared/theme';
import {
  Band,
  BottomSheet,
  Button,
  Chip,
  ConfirmDialog,
  Note,
  Row,
  ScreenHeader,
  SectionHeader,
  SettingRow,
  Stack,
  ToggleRow,
} from '@/shared/ui';

const GOAL_CHOICES = [2, 3, 4, 5, 6, 7];
/** 리마인더는 오후부터 의미가 있다. 오전에 "오늘 썼나요"는 물어볼 게 없다. */
const HOUR_CHOICES = Array.from({ length: 12 }, (_, i) => 12 + i);

function hourLabel(h: number): string {
  return h < 12 ? `오전 ${h}:00` : `오후 ${h === 12 ? 12 : h - 12}:00`;
}

export default function MissionSettings() {
  const weeklyGoal = useMissions((s) => s.weeklyGoal);
  const remind = useAppState((s) => s.notify.noSpendRemind);
  const setNotify = useAppState((s) => s.setNotify);
  const remindHour = useMissions((s) => s.remindHour);
  const configure = useMissions((s) => s.configure);
  const resetStreak = useMissions((s) => s.resetStreak);

  const [picking, setPicking] = useState<'goal' | 'hour' | null>(null);
  const [resetting, setResetting] = useState(false);

  return (
    <>
      <ScreenHeader title="미션 설정" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="미션 목표" first />
          <SettingRow
            label="주 목표일"
            value={`주 ${weeklyGoal}일`}
            onPress={() => setPicking('goal')}
          />
          <SettingRow label="무지출 기준" value="하루 지출 0원" />
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="알림" first />
          <ToggleRow
            label="무지출 리마인더"
            on={remind}
            onChange={(on) => setNotify('noSpendRemind', on)}
          />
          <SettingRow
            label="리마인더 시간"
            value={hourLabel(remindHour)}
            onPress={remind ? () => setPicking('hour') : undefined}
            dimmed={!remind}
          />
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="관리" first />
          <SettingRow label="스트릭 기록 초기화" danger onPress={() => setResetting(true)} />
        </Stack>

        <Note>
          지출 합계가 0원인 날을 무지출로 판정해요. 수입만 있는 날도 무지출이에요.
        </Note>
      </ScrollView>

      <BottomSheet
        visible={picking != null}
        title={picking === 'hour' ? '언제 알려드릴까요?' : '일주일에 며칠 도전할까요?'}
        onClose={() => setPicking(null)}
      >
        <Stack gap="5xl" style={styles.sheet}>
          <Row gap="md" style={styles.wrap}>
            {(picking === 'hour' ? HOUR_CHOICES : GOAL_CHOICES).map((v) => (
              <Chip
                key={v}
                label={picking === 'hour' ? hourLabel(v) : `주 ${v}일`}
                selected={picking === 'hour' ? v === remindHour : v === weeklyGoal}
                onPress={() => configure(picking === 'hour' ? { remindHour: v } : { weeklyGoal: v })}
              />
            ))}
          </Row>
          <Button label="확인" onPress={() => setPicking(null)} />
        </Stack>
      </BottomSheet>

      <ConfirmDialog
        visible={resetting}
        title="스트릭 기록을 지울까요?"
        message={'축하 기록만 지워져요.\n거래 내역과 무지출 판정은 그대로예요'}
        confirmLabel="초기화"
        onCancel={() => setResetting(false)}
        onConfirm={() => {
          resetStreak();
          setResetting(false);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  group: { paddingTop: space.md, paddingBottom: space.md },
  sheet: { paddingTop: space.md },
  wrap: { flexWrap: 'wrap', rowGap: space.md },
});
