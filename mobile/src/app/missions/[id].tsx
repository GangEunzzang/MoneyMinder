import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { COUNTED_LABEL, countedPeriod, countsToward, findMission, PERIOD_LABEL, periodMatters, targetLabel } from '@/entities/mission/model';
import { celebrationKey, useMissions } from '@/entities/mission/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { isExpense, type Transaction } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import {
  completion,
  countedTxns,
  MissionIcon,
  missionProgress,
  remainingLabel,
  startOfWeek,
  usePendingDay,
} from '@/features/mission';
import { KOREAN_WEEKDAYS, signedWon, toDateKey, withParticle, won } from '@/shared/lib/format';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  ConfirmDialog,
  ContentBadge,
  EmptyState,
  IconTarget,
  ListRow,
  NumText,
  ProgressBar,
  Row,
  ScreenHeader,
  SettingRow,
  SectionHeader,
  Stack,
  Summary,
  Text,
} from '@/shared/ui';

export default function MissionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const spec = findMission(id);
  const active = useMissions((s) => s.active.find((m) => m.id === id));
  const stop = useMissions((s) => s.stop);
  const confirmedDays = useMissions((s) => s.confirmedDays);
  const celebrated = useMissions((s) => s.celebrated);
  const transactions = useLedger((s) => s.transactions);
  const pending = usePendingDay();
  const categories = useCategories();
  const methods = usePaymentMethods((s) => s.methods);
  const [stopping, setStopping] = useState(false);

  const done = useMemo(
    () => (spec && active ? completion(spec, active, transactions, new Date(), confirmedDays) : null),
    [spec, active, transactions, confirmedDays],
  );

  /**
   * 완주는 회차가 닫힌 뒤 계속 참이라 화면에 들어올 때마다 검사해야 놓치지 않는다.
   * 축하 화면이 회차를 celebrated 에 남기므로 두 번 열리지는 않는다.
   */
  useFocusEffect(
    useCallback(() => {
      if (!spec || !done) return;
      if (celebrated.includes(celebrationKey(spec.id, done.periodKey))) return;
      router.push(`/missions/complete/${spec.id}`);
    }, [spec, done, celebrated]),
  );

  const view = useMemo(() => {
    if (!spec || !active) return null;
    const today = new Date();
    const from = startOfWeek(today);
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(from);
      d.setDate(from.getDate() + i);
      const key = toDateKey(d);
      const hits = transactions.filter(
        (t) => t.date === key && isExpense(t) && countsToward(spec, t),
      );

      return { key, future: key > toDateKey(today), count: hits.length };
    });

    return {
      progress: missionProgress(spec, active, transactions, today, pending),
      days,
      rows: countedTxns(spec, active.period, transactions, today)
        .sort((a, b) => b.date.localeCompare(a.date)),
      methodName: new Map(methods.map((m) => [m.id, m.name])),
    };
  }, [spec, active, transactions, methods, pending]);

  if (!spec || !active || !view) {
    return (
      <>
        <ScreenHeader title={spec?.title ?? '미션'} />
        <EmptyState
          icon={<IconTarget size={28} color={c.inkMuted} />}
          title="진행 중이 아닌 미션이에요"
          body={'진행 상황은 미션을 시작한 뒤\n여기서 볼 수 있어요'}
          actionLabel={spec ? '미션 시작하기' : '미션 고르기'}
          onAction={() => router.replace(spec ? `/missions/setup/${spec.id}` : '/missions')}
        />
      </>
    );
  }

  const { progress } = view;
  const counted = countedPeriod(spec, active.period);
  const span = COUNTED_LABEL[counted];
  // 기록 묶음은 미션이 세는 것으로 부른다. 「이번 주 기록」은 무엇을 센 건지 말하지 않는다.
  const countedName = spec.countedLabel ? `${spec.countedLabel} 결제` : spec.categoryId ? `${findCategory(categories, spec.categoryId).label} 결제` : '지출';
  const over = progress.ceiling && !progress.achieved;
  const reached = !progress.ceiling && progress.achieved;

  const renderRow = (t: Transaction, i: number) => {
    const cat = findCategory(categories, t.categoryId);
    const weekday = `${KOREAN_WEEKDAYS[(new Date(t.date).getDay() + 6) % 7]}요일`;
    const day = counted === 'month' ? `${Number(t.date.slice(8))}일 ${weekday}` : weekday;
    const method = t.paymentMethodId ? view.methodName.get(t.paymentMethodId) : null;

    return (
      <ListRow
        key={t.id}
        leading={<MerchantIcon merchant={t.merchant} category={cat} />}
        title={t.merchant || cat.label}
        subtitle={method ? `${day} · ${method}` : day}
        value={signedWon(-t.amount)}
        divider={i > 0}
      />
    );
  };

  return (
    <>
      <ScreenHeader title={spec.title} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Summary
          label={`${span} 진행`}
          value={spec.unit === 'won' ? won(progress.done) : String(progress.done)}
          unit={spec.unitLabel}
          color={over ? 'negative' : undefined}
          trailing={
            reached ? (
              <ContentBadge label="달성" tone="brand" />
            ) : over ? (
              <ContentBadge label="초과" tone="negative" />
            ) : undefined
          }
        >
          <ProgressBar
            value={progress.ratio}
            height={space.xs}
            color={over ? 'negative' : 'brandFill'}
          />
          <Row between gap="xl">
            <Text variant="label2" color="inkMuted">
              목표 {targetLabel(spec, progress.target)}
            </Text>
            <NumText variant="label2" weight="bold" color={over ? 'negative' : 'ink'}>
              {remainingLabel(spec, progress)}
            </NumText>
          </Row>
        </Summary>

        <Band />

        {spec.unit === 'count' ? (
          <Stack gap="xl" style={styles.block}>
            <SectionHeader title={`${progress.target}${spec.unitLabel} 중 ${progress.done}${spec.unitLabel} 썼어요`} first />
            <Row gap="md" style={styles.slots}>
              {Array.from({ length: progress.target }, (_, i) => {
                const used = i < progress.done;

                return (
                  <View
                    key={i}
                    style={[
                      styles.slot,
                      used
                        ? { backgroundColor: c[spec.tintSoft], borderColor: c[spec.tintSoft], borderStyle: 'solid' }
                        : { borderColor: c.lineStrong },
                    ]}
                  >
                    {used ? <MissionIcon spec={spec} size={24} bare /> : null}
                  </View>
                );
              })}
            </Row>
            <Text variant="label2" color="inkMuted">
              {progress.done >= progress.target
                ? `${span} 몫을 다 썼어요`
                : `${progress.target - progress.done}${spec.unitLabel} 더 쓸 수 있어요 · ${counted === 'month' ? '다음 달 1일에' : '월요일에'} 다시 채워져요`}
            </Text>
          </Stack>
        ) : (
          <Stack gap="xl" style={styles.block}>
            <SectionHeader title={`이번 주 요일별 ${countedName}`} first />
            <Row between style={styles.bars}>
              {view.days.map((d, i) => {
                const max = Math.max(2, ...view.days.map((x) => x.count));

                return (
                  <Stack key={d.key} gap="sm" center style={styles.barCol}>
                    <NumText variant="caption1" weight="bold" color={d.count > 0 ? 'ink' : 'inkFaint'}>
                      {d.future ? '' : d.count}
                    </NumText>
                    <View style={[styles.barTrack, { backgroundColor: d.future ? 'transparent' : c.fill }]}>
                      <View
                        style={[
                          styles.barFill,
                          { height: `${(d.count / max) * 100}%`, backgroundColor: c[spec.tint] },
                        ]}
                      />
                    </View>
                    <Text variant="caption2" weight="medium" color="inkMuted">
                      {KOREAN_WEEKDAYS[i]}
                    </Text>
                  </Stack>
                );
              })}
            </Row>
          </Stack>
        )}

        <Band thin />

        <Stack style={styles.list}>
          <SectionHeader title={`${span} ${countedName}`} meta={`${view.rows.length}건`} first />
          {view.rows.length === 0 ? (
            <Text variant="label2" color="inkMuted" style={styles.none}>
              {`${span}엔 아직 기록이 없어요`}
            </Text>
          ) : (
            view.rows.map(renderRow)
          )}
        </Stack>

        <Band thin />

        <Stack style={styles.list}>
          <SettingRow
            label="목표 바꾸기"
            value={`${periodMatters(spec) ? `${PERIOD_LABEL[active.period]} · ` : ''}${targetLabel(spec, active.target)}`}
            onPress={() => router.push(`/missions/setup/${spec.id}`)}
          />
          <SettingRow label="미션 그만두기" danger onPress={() => setStopping(true)} />
        </Stack>
      </ScrollView>


      <ConfirmDialog
        visible={stopping}
        title={`${withParticle(spec.title, '을', '를')} 그만둘까요?`}
        message="기록한 내역은 그대로 남아요"
        cancelLabel="계속하기"
        confirmLabel="그만두기"
        onCancel={() => setStopping(false)}
        onConfirm={() => {
          setStopping(false);
          stop(spec.id);
          router.back();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  slots: { flexWrap: 'wrap' },
  slot: { width: 52, height: 52, borderRadius: radius.pill, borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  bars: { height: 120, alignItems: 'flex-end' },
  barCol: { flex: 1 },
  barTrack: { width: 20, height: 72, borderRadius: radius.sm, justifyContent: 'flex-end', overflow: 'hidden' },
  barFill: { width: '100%', borderRadius: radius.sm },
  content: { paddingHorizontal: screenPadding, paddingBottom: space['5xl'] },
  block: { paddingVertical: space['4xl'] },
  list: { paddingTop: space.md },
  dot: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  none: { paddingVertical: space.xl },
});
