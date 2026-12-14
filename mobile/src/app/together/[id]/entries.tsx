import { router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  dayGroups,
  type Entry,
  EntryRow,
  latestFirst,
  ME,
  type Member,
  memberName,
  RemoteGate,
  sumOf,
  toEntry,
  toMember,
  useCategoryResolver,
  useGroupSummary,
  useRemote,
} from '@/features/together';
import { api, tokenUserId } from '@/shared/lib/api';
import {
  dateFull,
  monthHeading,
  monthKey,
  shiftMonth,
  withParticle,
  won,
  wonUnit,
} from '@/shared/lib/format';
import { screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  BottomSheet,
  Chip,
  EmptyState,
  FAB,
  IconCaretDown,
  IconReceipt,
  NumText,
  Row,
  ScreenHeader,
  SectionHeader,
  SheetOption,
  Stack,
  Text,
  TextButton,
} from '@/shared/ui';

const ALL = 'all';
const PICKER_MONTHS = 12;

type Month = { members: Member[]; entries: Entry[] };

export default function GroupEntries({
  groupId,
  header,
  tab,
}: {
  groupId?: string;
  header?: ReactNode;
  tab?: boolean;
} = {}) {
  const params = useLocalSearchParams<{ id: string }>();
  const id = groupId ?? params.id;
  const category = useCategoryResolver();
  const thisMonth = monthKey(new Date());
  const [ym, setYm] = useState(thisMonth);
  const [picking, setPicking] = useState(false);
  const months = useMemo(
    () => Array.from({ length: PICKER_MONTHS }, (_, i) => shiftMonth(thisMonth, -i)),
    [thisMonth],
  );
  const remote = useRemote(id ? `records:${id}:${ym}` : null, async (): Promise<Month> => {
    const gid = Number(id);
    const [group, records] = await Promise.all([
      api.sharing.summary(gid),
      api.sharing.records(gid, Number(ym.slice(0, 4)), Number(ym.slice(5))),
    ]);
    const myId = tokenUserId();

    return {
      members: group.members.map((m) => toMember(m, myId)),
      entries: latestFirst(records.map((r) => toEntry(r, myId, category))),
    };
  });

  return (
    <>
      {header !== undefined ? header : <ScreenHeader title="공유한 내역" />}
      <RemoteGate remote={remote}>
        {(month) => <Body id={id} ym={ym} tab={tab} month={month} onPickMonth={() => setPicking(true)} />}
      </RemoteGate>

      <BottomSheet visible={picking} title="월 선택" onClose={() => setPicking(false)}>
        <ScrollView style={styles.months} showsVerticalScrollIndicator={false}>
          {months.map((m) => (
            <SheetOption
              key={m}
              label={monthHeading(m)}
              selected={m === ym}
              onPress={() => {
                setYm(m);
                setPicking(false);
              }}
            />
          ))}
        </ScrollView>
      </BottomSheet>
    </>
  );
}

function Body({
  id,
  ym,
  tab,
  month: { members, entries },
  onPickMonth,
}: {
  id: string;
  ym: string;
  tab?: boolean;
  month: Month;
  onPickMonth: () => void;
}) {
  const c = useColors();
  const summary = useGroupSummary(id);
  const [who, setWho] = useState(ALL);

  const shown = who === ALL ? entries : entries.filter((e) => e.by === who);
  const days = dayGroups(shown);
  const spent = sumOf(shown, 'expense');
  const income = sumOf(shown, 'income');
  const chips = [
    { id: ALL, label: '전체' },
    ...members.map((m) => ({ id: m.id, label: m.id === ME ? '나' : m.name })),
  ];

  return (
    <ScrollView
      contentContainerStyle={[styles.content, tab && styles.tabContent]}
      showsVerticalScrollIndicator={false}
    >
      <Stack gap="xl" style={styles.summary}>
        <Row between>
          <Chip
            label={monthHeading(ym)}
            accessibilityLabel="월 선택"
            trailing={<IconCaretDown size={16} color={c.ink} />}
            onPress={onPickMonth}
          />
          {summary?.remainingBudget != null ? (
            <TextButton label="예산" onPress={() => router.push(`/together/${id}/budget`)} />
          ) : null}
        </Row>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.bleed}
          contentContainerStyle={styles.chips}
        >
          {chips.map((x) => (
            <Chip key={x.id} label={x.label} selected={x.id === who} onPress={() => setWho(x.id)} />
          ))}
        </ScrollView>
        <Stack>
          <Row between gap="xl" py="sm">
            <Text variant="body2" color="inkSoft">
              {who === ALL
                ? '공유한 지출'
                : who === ME
                  ? '내가 공유한 지출'
                  : `${withParticle(memberName(members, who), '이', '가')} 공유한 지출`}
            </Text>
            <NumText variant="body2" weight="bold">
              {wonUnit(spent)}
            </NumText>
          </Row>
          {income > 0 ? (
            <Row between gap="xl" py="sm">
              <Text variant="body2" color="inkSoft">
                공유한 수입
              </Text>
              <NumText variant="body2" weight="bold" color="positive">
                {wonUnit(income)}
              </NumText>
            </Row>
          ) : null}
        </Stack>
      </Stack>

      <Band />

      {days.length === 0 ? (
        <EmptyState
          inline
          icon={<IconReceipt size={28} color={c.inkMuted} />}
          title={`${monthHeading(ym)} 공유한 기록이 없어요`}
          body={'멤버가 자기 기록에서 공유를 켜면\n날짜별로 모여요'}
        />
      ) : (
        days.map((day) => {
          const out = sumOf(day.rows, 'expense');
          const got = sumOf(day.rows, 'income');

          return (
            <View key={day.date} style={[styles.day, { borderBottomColor: c.line }]}>
              <SectionHeader
                size="xsmall"
                first
                title={dateFull(day.date)}
                trailing={
                  <NumText variant="label1" color={out > 0 ? 'inkMuted' : 'positive'}>
                    {out > 0 ? `-${won(out)}` : `+${won(got)}`}
                  </NumText>
                }
              />
              {day.rows.map((e) => (
                <EntryRow
                  key={e.id}
                  entry={e}
                  members={members}
                  byAvatar
                  onPress={() =>
                    router.push(
                      e.txnId ? `/transaction/${e.txnId}` : `/together/${id}/entry/${e.id}?ym=${ym}`,
                    )
                  }
                />
              ))}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  tabContent: { paddingBottom: FAB + space['6xl'] },
  summary: { paddingTop: space.md, paddingBottom: space.xl },
  bleed: { marginHorizontal: -screenPadding },
  chips: { paddingHorizontal: screenPadding, gap: space.md },
  day: { paddingTop: space.xs, borderBottomWidth: 1 },
  months: { maxHeight: 420 },
});
