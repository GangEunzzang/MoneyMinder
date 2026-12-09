import { router } from 'expo-router';
import { type ReactNode, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { findMission, targetLabel } from '@/entities/mission/model';
import { useMissions } from '@/entities/mission/store';
import { filterMonth, monthKey } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import {
  badgeStates,
  currentStreak,
  longestStreak,
  earnedCount,
  MissionIcon,
  missionProgress,
  remainingLabel,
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
  IconChevronRight,
  NumText,
  ProgressBar,
  SectionHeader,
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

    return {
      week: done,
      achieved,
      noSpend,
      savings: noSpendSavings(filterMonth(transactions, ym), noSpend),
      streak: currentStreak(transactions, today),
      longest: longestStreak(transactions, today),
      todayIndex: weekdayIndex(today),
      spentToday: !done[weekdayIndex(today)],
      missions: active
        .filter((m) => m.id !== 'no-spend')
        .map((m) => {
          const spec = findMission(m.id);
          return spec ? { spec, active: m, progress: missionProgress(spec, m, transactions, today) } : null;
        })
        .filter((m): m is NonNullable<typeof m> => m != null),
    };
  }, [transactions, active]);

  const badges = useMemo(
    () => badgeStates(transactions, monthKey(new Date()), new Date(), celebrated.length),
    [transactions, celebrated],
  );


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
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/missions/calendar')}
        >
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
            <IconChevronRight size={16} color={c.inkFaint} />
          </Row>
        </Stack>
        </Pressable>

        <Band />
        <Stack style={styles.list}>
          <SectionHeader title="진행 중 미션" meta={`${view.missions.length}개`} first />
          {view.missions.map(({ spec, progress }) => {
            const over = progress.ceiling && !progress.achieved;

            return (
              <MissionRow
                key={spec.id}
                onPress={() => router.push(`/missions/${spec.id}`)}
                icon={<MissionIcon spec={spec} />}
                title={spec.title}
                subtitle={remainingLabel(spec, progress)}
                over={over}
                value={`${progress.done}/${targetLabel(spec, progress.target)}`}
                ratio={progress.ratio}
              />
            );
          })}
          <SettingRow label="미션 추가" onPress={() => router.push('/missions')} />
        </Stack>
        <Band thin />
        <Stack style={styles.list}>
          <SettingRow
            label="무지출 저금통"
            value={view.savings ? wonUnit(view.savings.amount) : '0원'}
            onPress={() => router.push('/missions/jar')}
          />
          <SettingRow
            label="배지"
            value={`${earnedCount(badges)} / ${badges.length}`}
            onPress={() => router.push('/missions/badges')}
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
  section: { paddingTop: space['4xl'], paddingBottom: space['3xl'] },
  row: { paddingVertical: space.xl },
  mini: { width: 72, alignItems: 'flex-end' },
});

function MissionRow({
  icon,
  title,
  subtitle,
  value,
  ratio,
  over,
  onPress,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  value: string;
  ratio: number;
  over: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <Row gap="md" style={styles.row}>
        {icon}
        <Stack gap="xxs" style={styles.fill}>
          <Text variant="body2" weight="medium">
            {title}
          </Text>
          <Text variant="label2" color={over ? 'negative' : 'inkMuted'}>
            {subtitle}
          </Text>
        </Stack>
        <Stack gap="xs" style={styles.mini}>
          <NumText variant="label1" weight="bold" color={over ? 'negative' : 'ink'}>
            {value}
          </NumText>
          <ProgressBar value={ratio} height={4} color={over ? 'negative' : 'brandFill'} />
        </Stack>
      </Row>
    </Pressable>
  );
}
