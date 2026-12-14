import { router, useLocalSearchParams } from 'expo-router';
import { type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CardThumb } from '@/entities/payment-method/CardFace';
import { usePaymentMethods } from '@/entities/payment-method/store';
import {
  AssetMark,
  EntryRow,
  type GroupHome as Home,
  ME,
  RemoteGate,
  toGroupHome,
  useCategoryResolver,
  useGroupSummary,
  useRemote,
} from '@/features/together';
import { api, tokenUserId } from '@/shared/lib/api';
import { dateHeading, monthKey, wonUnit } from '@/shared/lib/format';
import { type ColorName, radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  EmptyState,
  FAB,
  IconButton,
  IconChevronRight,
  IconPersons,
  IconReceipt,
  IconWallet,
  ListRow,
  NumText,
  PressOverlay,
  ProgressBar,
  Row,
  ScreenHeader,
  SectionHeader,
  SettingRow,
  Stack,
  Text,
  TextButton,
} from '@/shared/ui';

const RECENT = 4;

function Line({
  icon,
  label,
  value,
  color = 'ink',
  onPress,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  color?: ColorName;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${value}`} onPress={onPress}>
      {({ pressed }) => (
        <>
          <PressOverlay pressed={pressed} strength="light" radius={radius.card} bleed={space.xl} />
          <Row gap="xl" py="lg">
            {icon}
            <Text variant="body2" color="inkSoft" style={styles.fill}>
              {label}
            </Text>
            <NumText variant="body2" weight="bold" color={color}>
              {value}
            </NumText>
          </Row>
        </>
      )}
    </Pressable>
  );
}

export default function GroupHome({
  groupId,
  header,
  tab,
}: {
  groupId?: string;
  header?: ReactNode;
  tab?: boolean;
} = {}) {
  const c = useColors();
  const params = useLocalSearchParams<{ id: string }>();
  const id = groupId ?? params.id;
  const category = useCategoryResolver();
  const now = new Date();
  const ym = monthKey(now);
  const remote = useRemote(id ? `home:${id}:${ym}` : null, async () =>
    toGroupHome(
      await api.sharing.home(Number(id), now.getFullYear(), now.getMonth() + 1),
      tokenUserId(),
      category,
    ),
  );
  const summary = useGroupSummary(id);

  return (
    <>
      {header !== undefined ? (
        header
      ) : (
        <ScreenHeader
          title={remote.data?.name ?? summary?.name ?? '공유 그룹'}
          right={
            <IconButton label="멤버" onPress={() => router.push(`/together/${id}/members`)}>
              <IconPersons size={22} color={c.ink} />
            </IconButton>
          }
        />
      )}
      <RemoteGate remote={remote}>{(home) => <Body home={home} id={id} tab={tab} ym={ym} />}</RemoteGate>
    </>
  );
}

function Body({ home, id, tab, ym }: { home: Home; id: string; tab?: boolean; ym: string }) {
  const c = useColors();
  const methods = usePaymentMethods((s) => s.methods);
  const group = { id, name: home.name, members: home.members, budget: home.budget.budget };
  const admin = home.role === 'admin';
  const alone = home.members.length === 1;
  const view = home.budget;
  const month = home.recent;
  const assets = home.assets;
  const myCards = home.cards;
  const monthNum = Number(ym.slice(5));
  const percent = view.percent;

  return (
    <ScrollView
      contentContainerStyle={[styles.content, tab && styles.tabContent]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.block}>
        {group.budget > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${monthNum}월 그룹 예산 ${percent}% 사용, 그룹 예산 보기`}
            onPress={() => router.push(`/together/${group.id}/budget`)}
          >
            {({ pressed }) => (
              <>
                <PressOverlay pressed={pressed} strength="light" radius={radius.card} bleed={space.xl} />
                <Row between gap="xl">
                  <Text variant="headline2" weight="bold" color="inkStrong">
                    {`${monthNum}월 그룹 예산`}
                  </Text>
                  <Text variant="label1" color="inkMuted">
                    {`${view.daysLeft}일 남음`}
                  </Text>
                </Row>
                <Stack gap="md" style={styles.bar}>
                  <ProgressBar
                    value={view.ratio}
                    height={space.sm}
                    color={view.over ? 'negative' : 'brandFill'}
                  />
                  <Text variant="label2" color="inkMuted">
                    {`예산 ${wonUnit(view.budget)}의 ${percent}%`}
                  </Text>
                </Stack>
              </>
            )}
          </Pressable>
        ) : (
          <Row between gap="xl">
            <Text variant="headline2" weight="bold" color="inkStrong">
              {`${monthNum}월 지출`}
            </Text>
            {admin ? (
              <TextButton
                label="예산 정하기"
                size="small"
                onPress={() => router.push(`/together/${group.id}/budget?edit=1`)}
              />
            ) : null}
          </Row>
        )}
        <Stack style={styles.lines}>
          <Line
            icon={<IconReceipt size={20} color={c.inkSoft} />}
            label="공유한 지출"
            value={wonUnit(view.spent)}
            onPress={() => router.push(`/together/${group.id}/entries`)}
          />
          {group.budget > 0 ? (
            <Line
              icon={<IconWallet size={20} color={c.inkSoft} />}
              label={view.over ? '넘은 예산' : '남은 예산'}
              value={wonUnit(Math.abs(view.left))}
              color={view.over ? 'negative' : 'ink'}
              onPress={() => router.push(`/together/${group.id}/budget`)}
            />
          ) : null}
        </Stack>
        {group.budget > 0 || admin ? null : (
          <Text variant="label2" color="inkMuted">
            예산은 관리자가 정해요
          </Text>
        )}
      </View>

      <Band />

      <Stack style={styles.group}>
        <SectionHeader
          title="최근 공유한 지출"
          meta={month.length > 0 ? '전체 보기' : undefined}
          accent
          first
          onPressMeta={() => router.push(`/together/${group.id}/entries`)}
        />
        {month.length === 0 ? (
          <EmptyState
            inline
            title="아직 공유한 지출이 없어요"
            body={
              alone ? '내 기록에서 공유를 켜거나\n멤버를 초대해요' : '내 기록에서 공유를 켜면\n여기에 모여요'
            }
            actionLabel={alone && admin ? '초대하기' : undefined}
            onAction={alone && admin ? () => router.push(`/together/${group.id}/invite`) : undefined}
          />
        ) : (
          month
            .slice(0, RECENT)
            .map((e) => (
              <EntryRow
                key={e.id}
                entry={e}
                members={group.members}
                withDate
                byAvatar
                onPress={() =>
                  router.push(
                    e.txnId ? `/transaction/${e.txnId}` : `/together/${group.id}/entry/${e.id}?ym=${ym}`,
                  )
                }
              />
            ))
        )}
      </Stack>

      <Band thin />

      <Stack style={styles.group}>
        <SectionHeader title="공유한 자산" first />
        {assets.length === 0 ? (
          <Text variant="label1" color="inkMuted" style={styles.hint}>
            자산 화면에서 공유를 켜면 금액이 여기에 보여요
          </Text>
        ) : (
          assets.map((a) => (
            <ListRow
              key={a.id}
              leading={<AssetMark icon={a.icon} />}
              title={a.name}
              subtitle={`${a.by === ME ? '나' : a.byName} · ${dateHeading(a.asOf)} 기준`}
              value={wonUnit(a.amount)}
              onPress={a.by === ME ? () => router.push(`/assets/${a.id}`) : undefined}
            />
          ))
        )}
      </Stack>

      <Band thin />

      <Stack style={styles.group}>
        <SectionHeader
          title="자동 공유 카드"
          meta={myCards.length > 0 ? `${myCards.length}장` : undefined}
          first
        />
        {myCards.length === 0 ? (
          <Text variant="label1" color="inkMuted" style={styles.hint}>
            결제수단 화면에서 켜면 그 카드 기록이 바로 공유돼요
          </Text>
        ) : (
          myCards.map((m) => {
            const local = methods.find((x) => x.id === m.id);

            return (
              <ListRow
                key={m.id}
                leading={<CardThumb kind={local?.kind ?? 'card'} color={local?.color ?? 'violet'} />}
                title={m.name}
                subtitle="새 기록을 이 그룹에 자동 공유해요"
                trailing={<IconChevronRight size={16} color={c.inkFaint} />}
                onPress={() => router.push(`/payment-method/${m.id}`)}
              />
            );
          })
        )}
      </Stack>

      <Band thin />

      <Stack style={styles.group}>
        <SettingRow
          label="멤버"
          value={`${group.members.length}명`}
          onPress={() => router.push(`/together/${group.id}/members`)}
        />
        {admin ? (
          <SettingRow label="초대하기" onPress={() => router.push(`/together/${group.id}/invite`)} />
        ) : null}
      </Stack>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  tabContent: { paddingBottom: FAB + space['6xl'] },
  group: { paddingTop: space.md, paddingBottom: space.md },
  hint: { paddingVertical: space.md },
  block: { paddingTop: space['4xl'], paddingBottom: space['4xl'] },
  bar: { paddingTop: space['3xl'] },
  lines: { paddingVertical: space.md },
  fill: { flex: 1, minWidth: 0 },
});
