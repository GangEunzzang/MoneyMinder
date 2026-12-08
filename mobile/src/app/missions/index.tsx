import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { findMission, MISSIONS, targetLabel } from '@/entities/mission/model';
import { useMissions } from '@/entities/mission/store';
import { useLedger } from '@/entities/transaction/store';
import { missionProgress, remainingLabel } from '@/features/mission';
import { wonUnit } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  IconBadge,
  IconChevronRight,
  IconTarget,
  ListRow,
  Note,
  ProgressBar,
  ScreenHeader,
  SectionHeader,
  Stack,
  Text,
} from '@/shared/ui';

export default function MissionPicker() {
  const c = useColors();
  const active = useMissions((s) => s.active);
  const transactions = useLedger((s) => s.transactions);

  const view = useMemo(() => {
    const today = new Date();
    const running = active
      .map((m) => {
        const spec = findMission(m.id);

        return spec ? { spec, active: m, progress: missionProgress(spec, m, transactions, today) } : null;
      })
      .filter((x) => x != null);

    return {
      running,
      available: MISSIONS.filter((spec) => !active.some((m) => m.id === spec.id)),
    };
  }, [active, transactions]);

  return (
    <>
      <ScreenHeader title="미션 고르기" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack style={styles.group}>
          <SectionHeader title="진행 중" meta={`${view.running.length}개`} first />
          {view.running.length === 0 ? (
            <Text variant="label2" color="inkMuted" style={styles.none}>
              진행 중인 미션이 없어요. 아래에서 하나 골라 보세요.
            </Text>
          ) : (
            view.running.map(({ spec, active: m, progress }) => (
              <ListRow
                key={spec.id}
                leading={
                  <IconBadge tone={spec.tintSoft}>
                    <IconTarget size={18} color={c[spec.tint]} />
                  </IconBadge>
                }
                title={spec.title}
                subtitle={`${targetLabel(spec, m.target)} 목표 · ${remainingLabel(spec, progress)}`}
                value={
                  spec.unit === 'won'
                    ? wonUnit(progress.done)
                    : `${progress.done}/${progress.target}${spec.unitLabel}`
                }
                trailing={<IconChevronRight size={16} color={c.inkFaint} />}
                below={
                  <ProgressBar
                    value={progress.ratio}
                    height={space.xs}
                    color={progress.ceiling && !progress.achieved ? 'negative' : 'brandFill'}
                  />
                }
                onPress={() => router.push(`/missions/${spec.id}`)}
              />
            ))
          )}
        </Stack>

        {view.available.length > 0 ? (
          <>
            <Band thin />
            <Stack style={styles.group}>
              <SectionHeader title="더 고를 수 있어요" meta={`${view.available.length}개`} first />
              {view.available.map((spec) => (
                <ListRow
                  key={spec.id}
                  leading={
                    <IconBadge tone={spec.tintSoft}>
                      <IconTarget size={18} color={c[spec.tint]} />
                    </IconBadge>
                  }
                  title={spec.title}
                  subtitle={spec.summary}
                  trailing={<IconChevronRight size={16} color={c.inkFaint} />}
                  onPress={() => router.push(`/missions/setup/${spec.id}`)}
                />
              ))}
            </Stack>
          </>
        ) : null}

        <Note>
          {'미션은 여러 개를 동시에 할 수 있어요.\n끊긴 미션은 다른 미션에 영향을 주지 않아요.'}
        </Note>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  group: { paddingTop: space.md, paddingBottom: space['3xl'] },
  none: { paddingVertical: space.xl },
});
