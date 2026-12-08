import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useMissions } from '@/entities/mission/store';
import { monthKey } from '@/entities/transaction/model';
import { useLedger } from '@/entities/transaction/store';
import { type BadgeState, badgeStates, earnedCount } from '@/features/mission';
import { percent } from '@/shared/lib/format';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  IconAward,
  IconFlame,
  IconTrophy,
  Note,
  NumText,
  ProgressBar,
  Row,
  ScreenHeader,
  SectionHeader,
  Stack,
  Summary,
  Text,
} from '@/shared/ui';

/** 한 줄에 세 개. 네 개면 라벨이 줄바꿈되고 두 개면 허전하다. */
const PER_ROW = 3;

function Glyph({ badge, color }: { badge: BadgeState; color: string }) {
  if (badge.kind === 'mission') return <IconTrophy size={24} color={color} />;
  if (badge.kind === 'count') return <IconAward size={24} color={color} />;

  return <IconFlame size={24} color={color} />;
}

export default function BadgeCollection() {
  const c = useColors();
  const transactions = useLedger((s) => s.transactions);
  const celebrated = useMissions((s) => s.celebrated);

  const states = useMemo(
    () => badgeStates(transactions, monthKey(new Date()), new Date(), celebrated.length),
    [transactions, celebrated],
  );

  const earned = earnedCount(states);
  const rows: BadgeState[][] = [];
  for (let i = 0; i < states.length; i += PER_ROW) rows.push(states.slice(i, i + PER_ROW));

  return (
    <>
      <ScreenHeader title="배지 컬렉션" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Summary label="획득한 배지" value={String(earned)} unit="개" size="title3">
          <ProgressBar value={earned / states.length} height={space.xs} />
          <Row between>
            <Text variant="label2" color="inkMuted">
              전체 {states.length}개
            </Text>
            <NumText variant="label2" weight="bold">
              {percent(earned, states.length)}%
            </NumText>
          </Row>
        </Summary>

        <Band />

        <SectionHeader title="모든 배지" first />
        <Stack gap="5xl" style={styles.grid}>
          {rows.map((row) => (
            <Row key={row[0].id} style={styles.row}>
              {row.map((b) => (
                <Stack key={b.id} gap="md" center style={styles.cell}>
                  <View style={[styles.disc, { backgroundColor: b.earned ? c.brandSoft : c.fillStrong }]}>
                    <Glyph badge={b} color={b.earned ? c.brand : c.inkMuted} />
                  </View>
                  <Stack center>
                    <Text variant="caption1" weight="medium" color={b.earned ? 'ink' : 'inkMuted'}>
                      {b.label}
                    </Text>
                    <NumText variant="caption2" color="inkMuted" numberOfLines={1}>
                      {b.earned ? '획득' : `${Math.min(b.progress, b.goal)}/${b.goal}`}
                    </NumText>
                  </Stack>
                </Stack>
              ))}
              {row.length < PER_ROW
                ? Array.from({ length: PER_ROW - row.length }, (_, i) => (
                    <View key={`pad-${i}`} style={styles.cell} />
                  ))
                : null}
            </Row>
          ))}
        </Stack>

        <Note>
          연속 무지출, 한 달 무지출 일수, 미션 완주로 받는 배지가 섞여 있어요. 스트릭이 끊겨도 받을 수 있는 배지가 남아요.
        </Note>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  grid: { paddingTop: space.xl },
  row: { alignItems: 'flex-start' },
  cell: { flex: 1 },
  disc: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
