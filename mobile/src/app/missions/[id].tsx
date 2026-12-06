import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { findCategory } from '@/entities/category/model';
import { useCategories } from '@/entities/category/store';
import { findMission, PERIOD_LABEL, targetLabel } from '@/entities/mission/model';
import { celebrationKey, useMissions } from '@/entities/mission/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { isExpense, type Transaction } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { completion, missionProgress, remainingLabel, startOfWeek } from '@/features/mission';
import { KOREAN_WEEKDAYS, signedWon, toDateKey, withParticle, won } from '@/shared/lib/format';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  ConfirmDialog,
  ContentBadge,
  EmptyState,
  IconCheck,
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
  const celebrated = useMissions((s) => s.celebrated);
  const transactions = useLedger((s) => s.transactions);
  const categories = useCategories();
  const methods = usePaymentMethods((s) => s.methods);
  const [stopping, setStopping] = useState(false);

  const done = useMemo(
    () => (spec && active ? completion(spec, active, transactions, new Date()) : null),
    [spec, active, transactions],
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
        (t) => t.date === key && isExpense(t) && (spec.categoryId == null || t.categoryId === spec.categoryId),
      );

      return { key, future: key > toDateKey(today), count: hits.length };
    });

    return {
      progress: missionProgress(spec, active, transactions, today),
      days,
      rows: transactions
        .filter(
          (t) =>
            t.date >= toDateKey(from) &&
            t.date <= toDateKey(today) &&
            isExpense(t) &&
            (spec.categoryId == null || t.categoryId === spec.categoryId),
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
      methodName: new Map(methods.map((m) => [m.id, m.name])),
    };
  }, [spec, active, transactions, methods]);

  if (!spec || !active || !view) {
    return (
      <>
        <ScreenHeader title={spec?.title ?? '미션'} />
        <EmptyState
          icon={<IconTarget size={28} color={c.inkMuted} />}
          title="진행 중이 아닌 미션이에요"
          body={'목표를 정하고 시작하면\n진행 상황을 여기서 볼 수 있어요'}
          actionLabel={spec ? '미션 시작하기' : '미션 고르기'}
          onAction={() => router.replace(spec ? `/missions/setup/${spec.id}` : '/missions')}
        />
      </>
    );
  }

  const { progress } = view;
  const over = progress.ceiling && !progress.achieved;
  const reached = !progress.ceiling && progress.achieved;

  const renderRow = (t: Transaction, i: number) => {
    const cat = findCategory(categories, t.categoryId);
    const day = KOREAN_WEEKDAYS[(new Date(t.date).getDay() + 6) % 7];
    const method = t.paymentMethodId ? view.methodName.get(t.paymentMethodId) : null;

    return (
      <ListRow
        key={t.id}
        leading={<MerchantIcon merchant={t.merchant} category={cat} />}
        title={t.merchant || cat.label}
        subtitle={method ? `${day}요일 · ${method}` : `${day}요일`}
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
          label={`${PERIOD_LABEL[active.period]} 진행`}
          value={spec.unit === 'won' ? won(progress.done) : String(progress.done)}
          unit={spec.unitLabel}
          size="title3"
          color={over ? 'negative' : undefined}
          trailing={
            reached ? (
              <ContentBadge label="달성" tone="violet" />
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

        <Stack gap="3xl" style={styles.block}>
          <SectionHeader title="요일별 지출" first />
          <Row between>
            {view.days.map((d, i) => {
              const quiet = !d.future && d.count === 0;

              return (
                <Stack key={d.key} gap="sm" center>
                  <Text variant="caption2" weight="medium" color="inkMuted">
                    {KOREAN_WEEKDAYS[i]}
                  </Text>
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: quiet ? c.brandFill : d.future ? c.fillStrong : c.fill },
                    ]}
                  >
                    {quiet ? (
                      <IconCheck size={16} color={c.onColor} />
                    ) : d.future ? null : (
                      <NumText variant="caption1" weight="bold" color="inkSoft">
                        {d.count}
                      </NumText>
                    )}
                  </View>
                </Stack>
              );
            })}
          </Row>
          <Text variant="label2" color="inkMuted">
            숫자는 그날 쓴 횟수, 체크는 안 쓴 날이에요
          </Text>
        </Stack>

        <Band />

        <Stack style={styles.list}>
          <SectionHeader title="이번 주 기록" meta={`${view.rows.length}건`} first />
          {view.rows.length === 0 ? (
            <Text variant="label2" color="inkMuted" style={styles.none}>
              이번 주엔 아직 기록이 없어요
            </Text>
          ) : (
            view.rows.map(renderRow)
          )}
        </Stack>

        <Band />

        <Stack style={styles.list}>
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
