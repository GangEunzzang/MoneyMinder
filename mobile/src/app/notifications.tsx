import { Fragment } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { type NotifyKey, useAppState } from '@/entities/app/store';
import { screenPadding, space } from '@/shared/theme';
import { Band, Note, ScreenHeader, SectionHeader, Stack, ToggleRow } from '@/shared/ui';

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

  return (
    <>
      <ScreenHeader title="알림 설정" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {GROUPS.map((group, gi) => (
          <Fragment key={group.title}>
            {gi > 0 ? <Band thin /> : null}
            <Stack style={styles.group}>
              <SectionHeader size="xsmall" title={group.title} first />
              {group.rows.map((row, i) => (
                <ToggleRow
                  key={row.key}
                  label={row.label}
                  divider={i > 0}
                  on={notify[row.key]}
                  onChange={(on) => setNotify(row.key, on)}
                />
              ))}
            </Stack>
          </Fragment>
        ))}

        <Note>
          알림은 아직 기기에 실제로 오지 않아요. 여기서 정해둔 값은 푸시를 붙일 때 그대로 써요.
        </Note>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['7xl'] },
  group: { paddingTop: space.md, paddingBottom: space.md },
});
