import { Fragment, useEffect, useState } from 'react';
import { AppState, Linking, ScrollView, StyleSheet } from 'react-native';

import { type NotifyKey, useAppState } from '@/entities/app/store';
import { useMissions } from '@/entities/mission/store';
import { hourLabel, RemindHourSheet } from '@/features/mission';
import { hasPermission } from '@/shared/lib/notifications';
import { screenPadding, space } from '@/shared/theme';
import { Band, ScreenHeader, SectionHeader, SettingRow, Stack, ToggleRow } from '@/shared/ui';

const GROUPS: { title: string; rows: { key: NotifyKey; label: string }[] }[] = [
  {
    title: '무지출 미션',
    rows: [
      { key: 'noSpendRemind', label: '무지출 리마인더' },
      { key: 'missionDone', label: '미션 달성 알림' },
      { key: 'badge', label: '배지 획득 알림' },
    ],
  },
  {
    title: '가계부',
    rows: [
      { key: 'budgetOver', label: '예산 초과 경고' },
      { key: 'weekly', label: '주간 리포트' },
      { key: 'bigSpend', label: '큰 지출 알림' },
    ],
  },
  { title: '기타', rows: [{ key: 'marketing', label: '마케팅 정보 수신' }] },
];

export default function NotificationSettings() {
  const notify = useAppState((s) => s.notify);
  const setNotify = useAppState((s) => s.setNotify);
  // 앱 안 스위치를 켜도 기기에서 막혀 있으면 알림이 오지 않는다. 그 상태를 맨 위에 보인다.
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const remindHour = useMissions((s) => s.remindHour);
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    const check = () => hasPermission().then(setAllowed).catch(() => setAllowed(null));
    check();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && check());

    return () => sub.remove();
  }, []);

  return (
    <>
      <ScreenHeader title="알림 설정" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {allowed == null ? null : (
          <>
            <Stack style={styles.group}>
              <SettingRow
                label="기기 알림"
                value={allowed ? '허용됨' : '꺼져 있음 · 설정 열기'}
                onPress={allowed ? undefined : () => Linking.openSettings().catch(() => undefined)}
              />
            </Stack>
            <Band thin />
          </>
        )}
        {GROUPS.map((group, gi) => (
          <Fragment key={group.title}>
            {gi > 0 ? <Band thin /> : null}
            <Stack style={styles.group}>
              <SectionHeader size="xsmall" title={group.title} first />
              {group.rows.map((row, i) => (
                <Fragment key={row.key}>
                  <ToggleRow
                    label={row.label}
                    divider={i > 0}
                    on={notify[row.key]}
                    onChange={(on) => setNotify(row.key, on)}
                  />
                  {row.key === 'noSpendRemind' ? (
                    <SettingRow
                      label="리마인더 시간"
                      value={hourLabel(remindHour)}
                      dimmed={!notify.noSpendRemind}
                      onPress={notify.noSpendRemind ? () => setPicking(true) : undefined}
                    />
                  ) : null}
                </Fragment>
              ))}
            </Stack>
          </Fragment>
        ))}

      </ScrollView>
      <RemindHourSheet visible={picking} onClose={() => setPicking(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['7xl'] },
  group: { paddingTop: space.md, paddingBottom: space.md },
});
