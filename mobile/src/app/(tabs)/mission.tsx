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
  AmountText,
  Band,
  FAB,
  ContentBadge,
  IconButton,
  IconTune,
  NumText,
  Row,
  ScreenHeader,
  SectionHeader,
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
            <IconTune size={24} color={c.ink} />
          </IconButton>
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack style={styles.hero}>
          <Text variant="label1" weight="medium" color="inkMuted">
            연속 무지출
          </Text>
          <AmountText value={String(view.streak)} size="title3" unit="일째" />
          <Text variant="label2" color="inkMuted">
            최장 {view.longest}일 · 이번 달 {view.noSpend}일
          </Text>
        </Stack>

        <Band />

        <Stack gap="3xl" style={styles.block}>
          <SectionHeader
            title="이번 주 목표"
            first
            trailing={reached ? <ContentBadge label="달성" tone="violet" /> : undefined}
          />
          <WeekDots week={view.week} todayIndex={view.todayIndex} />
          <Row between>
            <Text variant="label2" color="inkMuted">
              주 {weeklyGoal}일 목표
            </Text>
            <NumText variant="label2" weight="bold">
              {view.achieved}일 달성
            </NumText>
          </Row>
          {reached ? null : (
            <Text variant="label2" color="inkMuted">
              {view.spentToday
                ? `오늘은 지출이 있어요. ${weeklyGoal - view.achieved}일 더 성공하면 목표 달성`
                : '오늘 무지출이면 하루가 더해져요'}
            </Text>
          )}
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
  hero: { paddingBottom: space['4xl'] },
  block: { paddingVertical: space['4xl'] },
  list: { paddingTop: space.md },
});
