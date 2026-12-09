import { router } from 'expo-router';
import { Fragment, useEffect, useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useInbox } from '@/features/notification';
import { daysBetween, relativeDay } from '@/shared/lib/format';
import { type NotificationRoute } from '@/shared/lib/notifications';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  EmptyState,
  IconBell,
  IconButton,
  IconFlame,
  IconRepeat,
  IconSettings,
  IconWallet,
  ListRow,
  Row,
  ScreenHeader,
  SectionHeader,
  Stack,
  Text,
} from '@/shared/ui';

const HOUR = 3_600_000;
const RECENT_DAYS = 7;

function Glyph({ route }: { route?: NotificationRoute }) {
  const c = useColors();
  const icon =
    route === '/mission' ? (
      <IconFlame size={20} color={c.brand} />
    ) : route === '/recurring' ? (
      <IconRepeat size={20} color={c.brand} />
    ) : route === '/monthly' ? (
      <IconWallet size={20} color={c.brand} />
    ) : (
      <IconBell size={20} color={c.brand} />
    );

  return <View style={[styles.glyph, { backgroundColor: c.brandSoft }]}>{icon}</View>;
}

function when(at: number, now: Date): string {
  const days = daysBetween(new Date(at), now);
  if (days > 0) return relativeDay(-days);

  const hours = Math.floor((now.getTime() - at) / HOUR);

  return hours < 1 ? '방금' : `${hours}시간 전`;
}

export default function InboxScreen() {
  const c = useColors();
  const items = useInbox((s) => s.items);
  const readAll = useInbox((s) => s.readAll);
  const now = useMemo(() => new Date(), []);

  // 나갈 때 읽음으로 바꾼다. 들어오자마자 바꾸면 무엇이 새것이었는지 못 본다.
  useEffect(() => () => readAll(), [readAll]);

  const groups = useMemo(() => {
    const sorted = [...items].sort((a, b) => b.at - a.at);
    const age = (at: number) => daysBetween(new Date(at), now);

    return [
      { title: `최근 ${RECENT_DAYS}일`, rows: sorted.filter((i) => age(i.at) < RECENT_DAYS) },
      { title: '이전', rows: sorted.filter((i) => age(i.at) >= RECENT_DAYS) },
    ].filter((g) => g.rows.length > 0);
  }, [items, now]);

  return (
    <>
      <ScreenHeader
        title="알림"
        right={
          <IconButton label="알림 설정" onPress={() => router.push('/notifications')}>
            <IconSettings size={22} color={c.ink} />
          </IconButton>
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {groups.length === 0 ? (
          <EmptyState
            icon={<IconBell size={28} color={c.inkMuted} />}
            title="받은 알림이 없어요"
            body="예산 · 미션 · 고정 지출 알림이 여기 모여요"
          />
        ) : null}
        {groups.map((g, gi) => (
          <Fragment key={g.title}>
            {gi > 0 ? <Band thin /> : null}
            <Stack style={styles.group}>
              <SectionHeader size="xsmall" title={g.title} first />
              {g.rows.map((i) => (
                <ListRow
                  key={i.id}
                  leading={<Glyph route={i.route} />}
                  title={i.title}
                  subtitle={i.body}
                  trailing={
                    <Row gap="xs">
                      <Text variant="label2" color="inkMuted">
                        {when(i.at, now)}
                      </Text>
                      <View style={[styles.dot, { backgroundColor: i.read ? 'transparent' : c.brand }]} />
                    </Row>
                  }
                  onPress={i.route ? () => router.push(i.route as NotificationRoute) : undefined}
                />
              ))}
            </Stack>
          </Fragment>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['7xl'] },
  group: { paddingTop: space.md, paddingBottom: space.md },
  glyph: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 6, height: 6, borderRadius: radius.pill },
});
