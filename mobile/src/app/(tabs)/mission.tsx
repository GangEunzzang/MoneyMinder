import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { findMission, targetLabel } from '@/entities/mission/model';
import { useMissions } from '@/entities/mission/store';
import { filterMonth, monthKey } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import {
  badgeStates,
  currentStreak,
  longestStreak,
  earnedCount,
  missionProgress,
  noSpendDaysInMonth,
  noSpendSavings,
  startOfWeek,
  weekProgress,
  WeekDots,
} from '@/features/mission';
import { weekdayIndex, wonUnit } from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  FAB,
  ContentBadge,
  IconButton,
  IconFlame,
  IconTune,
  Row,
  ScreenHeader,
  SettingRow,
  Snackbar,
  Stack,
  Text,
} from '@/shared/ui';

export default function MissionScreen() {
  const c = useColors();
  const transactions = useLedger((s) => s.transactions);
  const active = useMissions((s) => s.active);
  const weeklyGoal = useMissions((s) => s.weeklyGoal);
  const celebrated = useMissions((s) => s.celebrated);
  const seenBadges = useMissions((s) => s.seenBadges);
  const seeBadges = useMissions((s) => s.seeBadges);

  const view = useMemo(() => {
    const today = new Date();
    const ym = monthKey(today);
    const { done, achieved } = weekProgress(transactions, startOfWeek(today), today);
    const noSpend = noSpendDaysInMonth(transactions, ym, today);
    const other = active.find((m) => m.id !== 'no-spend');
    const otherSpec = other ? findMission(other.id) : undefined;

    return {
      week: done,
      achieved,
      noSpend,
      savings: noSpendSavings(filterMonth(transactions, ym), noSpend),
      streak: currentStreak(transactions, today),
      longest: longestStreak(transactions, today),
      todayIndex: weekdayIndex(today),
      spentToday: !done[weekdayIndex(today)],
      other:
        other && otherSpec
          ? { spec: otherSpec, progress: missionProgress(otherSpec, other, transactions, today) }
          : null,
    };
  }, [transactions, active]);

  const badges = useMemo(
    () => badgeStates(transactions, monthKey(new Date()), new Date(), celebrated.length),
    [transactions, celebrated],
  );

  const otherLabel = view.other
    ? `${view.other.spec.title} ${view.other.progress.done}/${targetLabel(view.other.spec, view.other.progress.target)}`
    : undefined;

  const fresh = badges.filter((b) => b.earned && !seenBadges.includes(b.id));
  const newest = fresh[fresh.length - 1] ?? null;
  const reached = view.achieved >= weeklyGoal;

  return (
    <>
      <ScreenHeader
        variant="display"
        title="미션"
        right={
          <IconButton label="미션 설정" onPress={() => router.push('/missions/settings')}>
            <IconTune size={22} color={c.ink} />
          </IconButton>
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* 홈과 같은 꼴(17pt 한 줄 + 이번 주 띠). 같은 숫자가 탭마다 다른 크기로 보이지 않게 한다. */}
        <Stack gap="3xl" style={styles.hero}>
          <Row gap="md">
            <IconFlame size={24} color={c.brand} />
            <Text variant="headline2" weight="bold" color="inkStrong" style={styles.fill}>
              무지출{' '}
              <Text variant="headline2" weight="bold" color="brand">
                {view.streak}일째
              </Text>
            </Text>
            <Text variant="label1" color="inkMuted">
              최장 {view.longest}일
            </Text>
          </Row>
          <WeekDots week={view.week} todayIndex={view.todayIndex} />
          <Row between gap="xl">
            <Text variant="label2" color="inkMuted" style={styles.fill}>
              {reached
                ? `이번 주 목표 ${weeklyGoal}일을 채웠어요`
                : view.spentToday
                  ? `오늘은 지출이 있어요 · 목표까지 ${weeklyGoal - view.achieved}일 남았어요`
                  : `이번 주 ${view.achieved}일 · 목표까지 ${weeklyGoal - view.achieved}일 남았어요`}
            </Text>
            {reached ? <ContentBadge label="달성" /> : null}
          </Row>
        </Stack>

        <Band />

        <Stack style={styles.list}>
          <SettingRow
            label="무지출 캘린더"
            value={`이번 달 ${view.noSpend}일`}
            onPress={() => router.push('/missions/calendar')}
          />
          <SettingRow
            label="무지출 저금통"
            value={view.savings ? wonUnit(view.savings.amount) : undefined}
            onPress={() => router.push('/missions/jar')}
          />
          <SettingRow
            label="배지 컬렉션"
            value={`${earnedCount(badges)} / ${badges.length}`}
            onPress={() => router.push('/missions/badges')}
          />
          <SettingRow
            label="다른 미션"
            value={otherLabel}
            onPress={() => router.push('/missions')}
          />
        </Stack>
      </ScrollView>

      <Snackbar
        visible={newest != null}
        offset={FAB + space['3xl']}
        heading={`${newest?.label ?? ''} 배지 획득`}
        description={newest?.hint}
        actionLabel="보러 가기"
        onDismiss={() => seeBadges(fresh.map((b) => b.id))}
        onAction={() => {
          seeBadges(fresh.map((b) => b.id));
          router.push('/missions/badges');
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: FAB + space['6xl'] },
  hero: { paddingTop: space.md, paddingBottom: space['4xl'] },
  fill: { flex: 1 },
  list: { paddingTop: space.md },
});
