import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { radius, screenPadding, space, useColors } from '@/shared/theme';
import type { ShortcutLogEntry, ShortcutOutcome } from '@/entities/capture/model';
import { useCapture } from '@/entities/capture/store';
import { useSession } from '@/entities/session/store';
import {
  Accordion,
  ActionArea,
  Band,
  Button,
  ContentBadge,
  IconBadge,
  IconBell,
  IconCircleCheckFill,
  IconPhone,
  type IconProps,
  ListRow,
  ProgressTracker,
  Row,
  ScreenHeader,
  SectionHeader,
  SectionMessage,
  Stack,
  Text,
  TextButton,
  ToggleRow,
  type TrackerStep,
} from '@/shared/ui';

const ACTION = '머니마인더에 결제 기록';

type Trigger = 'sms' | 'push';
type Status = 'idle' | 'waiting' | 'connected';
type Tap = { before?: string; target: string; after?: string };

const NEW_AUTOMATION = '「자동화」 → 「＋」 → ';
const PICK_ACTION: Tap = { target: ACTION, after: ' 누르고 완료 · 입력은 저절로 들어가요' };

const TRIGGERS: {
  key: Trigger;
  title: string;
  hint: string;
  Icon: (p: IconProps) => React.ReactElement;
  badge?: string;
  taps: Tap[];
}[] = [
  {
    key: 'sms',
    title: '카드 문자',
    hint: '결제 문자가 오는 모든 카드',
    Icon: IconPhone,
    taps: [
      { before: NEW_AUTOMATION, target: '메시지', after: ' · 「승인」 포함' },
      { target: '즉시 실행', after: ' 켜고 다음' },
      PICK_ACTION,
    ],
  },
  {
    key: 'push',
    title: '카드 앱 알림',
    hint: '카드 · 페이 앱 푸시',
    Icon: IconBell,
    badge: '추천',
    taps: [
      { before: NEW_AUTOMATION, target: '알림', after: ' · 카드 앱 고르기' },
      { target: '즉시 실행', after: ' 켜고 다음' },
      PICK_ACTION,
      { before: '토스 · 카카오페이처럼 카드사 이름이 없는 알림만 ', target: '카드 앱', after: ' 고르기' },
    ],
  },
];

const OUTCOME: Record<ShortcutOutcome, { label: string; tone: 'positive' | 'brand' | 'neutral' | 'negative' }> = {
  recorded: { label: '기록됨', tone: 'positive' },
  cancelled: { label: '취소 반영', tone: 'positive' },
  review: { label: '확인 필요', tone: 'brand' },
  duplicate: { label: '이미 기록', tone: 'neutral' },
  unread: { label: '못 읽음', tone: 'negative' },
};

const UNREAD_REASON: Record<string, string> = {
  'no-issuer': '동작에서 「카드 앱」을 골라 주세요',
  'no-amount': '금액을 못 찾았어요',
  'not-payment': '결제 문구가 없어요',
  rejected: '결제가 아닌 글이에요',
  empty: '빈 글이 왔어요',
};

// 「알림」 트리거는 iOS 27 단축어부터 있다.
const PUSH_TRIGGER = Platform.OS === 'ios' && Number.parseInt(String(Platform.Version), 10) >= 27;

function LogRow({ entry }: { entry: ShortcutLogEntry }) {
  const setFlash = useSession((s) => s.setFlash);
  const outcome = OUTCOME[entry.outcome];
  const reason = entry.outcome === 'unread' ? UNREAD_REASON[entry.reason ?? ''] : undefined;
  const copy = () => {
    Clipboard.setStringAsync(entry.text).catch(() => undefined);
    setFlash('받은 글을 복사했어요');
  };

  return (
    <ListRow
      title={entry.text.replace(/\s+/g, ' ')}
      subtitle={reason ? `${stamp(entry.at)} · ${reason}` : stamp(entry.at)}
      trailing={<ContentBadge label={outcome.label} tone={outcome.tone} />}
      onPress={copy}
    />
  );
}

const open = (url: string) => Linking.openURL(url).catch(() => undefined);

function stamp(at: number) {
  const d = new Date(at);
  const pad = (n: number) => String(n).padStart(2, '0');

  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function TapList({ taps }: { taps: Tap[] }) {
  const c = useColors();

  return (
    <View style={[styles.taps, { backgroundColor: c.fillSoft }]}>
      {taps.map((tap, i) => (
        <Row key={`${tap.target}-${i}`} gap="md" style={styles.tap}>
          <View style={[styles.tapNo, { backgroundColor: c.bg }]}>
            <Text variant="caption1" weight="bold" color="brand">
              {i + 1}
            </Text>
          </View>
          <Text variant="label1" color="inkSoft" style={styles.fill}>
            {tap.before}
            <Text variant="label1" weight="bold" color="inkStrong">
              {`「${tap.target}」`}
            </Text>
            {tap.after}
          </Text>
        </Row>
      ))}
    </View>
  );
}

export default function CaptureShortcut() {
  const c = useColors();
  const { first } = useLocalSearchParams<{ first?: string }>();
  const onboarding = first === '1';
  const linkAutoSave = useCapture((s) => s.linkAutoSave);
  const setLinkAutoSave = useCapture((s) => s.setLinkAutoSave);
  const readyAt = useCapture((s) => s.shortcutReadyAt);
  const lastAt = useCapture((s) => s.autoLastAt);
  const count = useCapture((s) => s.autoCount);
  const markReady = useCapture((s) => s.markShortcutReady);
  const reset = useCapture((s) => s.resetShortcut);
  const log = useCapture((s) => s.shortcutLog);
  const [trigger, setTrigger] = useState<Trigger>(PUSH_TRIGGER ? 'push' : 'sms');
  const [opened, setOpened] = useState(false);

  const status: Status = lastAt ? 'connected' : readyAt ? 'waiting' : 'idle';
  const picked = TRIGGERS.find((t) => t.key === trigger)!;
  const leave = () => (onboarding ? router.replace('/') : router.back());
  const openShortcuts = () => {
    setOpened(true);
    open('shortcuts://');
  };

  const steps: TrackerStep[] = [
    {
      id: 'pick',
      label: '언제 기록할지 고르기',
      state: status === 'idle' ? 'active' : 'done',
      children: (
        <View>
          {TRIGGERS.filter((t) => t.key !== 'push' || PUSH_TRIGGER).map((t) => {
            const on = t.key === trigger;

            return (
              <ListRow
                key={t.key}
                leading={
                  <IconBadge tone={on ? 'brandSoft' : 'fill'} round="pill">
                    <t.Icon size={18} color={on ? c.brand : c.inkMuted} />
                  </IconBadge>
                }
                title={t.title}
                subtitle={t.hint}
                trailing={
                  <Row gap="sm">
                    {t.badge ? <ContentBadge label={t.badge} tone="brand" /> : null}
                    {on ? (
                      <IconCircleCheckFill size={22} color={c.brand} />
                    ) : (
                      <View style={[styles.radio, { borderColor: c.lineStrong }]} />
                    )}
                  </Row>
                }
                onPress={() => setTrigger(t.key)}
              />
            );
          })}
        </View>
      ),
    },
    {
      id: 'automate',
      label: '단축어 앱에서 자동화 만들기',
      state: status === 'idle' ? 'todo' : 'done',
      children: (
        <Stack gap="md">
          <TapList taps={picked.taps} />
          <Text variant="caption1" color="inkMuted">
            {`「${ACTION}」은 단축어 앱에 이미 들어 있어요`}
          </Text>
        </Stack>
      ),
    },
    {
      id: 'confirm',
      label: '첫 결제로 자동 확인',
      state: status === 'connected' ? 'done' : status === 'waiting' ? 'active' : 'todo',
      children: (
        <Text variant="label2" color={status === 'connected' ? 'positive' : 'inkMuted'}>
          {status === 'connected'
            ? `${stamp(lastAt!)} 에 받았어요 · 지금까지 ${count}건`
            : '결제를 받아 두었다가 앱을 열면 여기서 확인돼요'}
        </Text>
      ),
    },
  ];

  const message =
    status === 'connected'
      ? ({ variant: 'positive', title: '연결됐어요', description: '결제마다 받아 두고 앱을 열면 내역에 넣어요' } as const)
      : status === 'waiting'
        ? ({ variant: 'cautionary', title: '첫 결제를 기다리는 중', description: '들어오면 「연결됐어요」로 바뀌어요' } as const)
        : ({
            variant: 'info',
            title: '자동화 하나만 직접 만들면 돼요',
            description: 'iPhone 은 앱이 자동화를 대신 만들 수 없어요 · 1분이면 끝나요',
          } as const);

  return (
    <>
      <ScreenHeader title="카드 결제 자동 기록" onBack={onboarding ? leave : undefined} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack gap="md" style={styles.group}>
          <SectionMessage {...message} />
          {status !== 'idle' ? (
            <Row>
              <TextButton label="처음부터 다시 설정" size="small" color="inkMuted" onPress={reset} />
            </Row>
          ) : null}
        </Stack>

        <ProgressTracker steps={steps} />

        {log.length > 0 ? (
          <>
            <Band thin />
            <SectionHeader title="최근 받은 결제" meta="누르면 받은 글을 복사해요" first />
            <View>
              {log.map((entry) => (
                <LogRow key={`${entry.at}-${entry.text}`} entry={entry} />
              ))}
            </View>
          </>
        ) : null}

        <Band thin />

        <ToggleRow
          label="링크로 받은 결제 바로 저장"
          hint="「머니마인더에 결제 기록」 동작으로 받은 결제는 늘 바로 저장해요"
          on={linkAutoSave}
          onChange={setLinkAutoSave}
        />

        <Band thin />

        <Accordion
          title="왜 자동화는 직접 만드나요?"
          description="iPhone 은 문자 · 결제를 읽는 자동화를 앱이 대신 만들지 못하게 막아 두었어요. 그래서 다른 가계부 앱도 모두 이 한 번은 직접 만들어요. 대신 머니마인더 동작이 단축어 앱에 이미 들어 있어서 고르기만 하면 돼요."
        />
        <Accordion
          divider
          title="안 될 때"
          description={
            '「최근 받은 결제」에서 받은 글과 결과를 볼 수 있어요. 「못 읽음」은 눌러 복사한 뒤 문의로 보내 주세요.\n\n' +
            '카드 앱 알림 자동화는 iPhone 이 가끔 알림을 건너뛰어요. 빠진 결제는 「문자 붙여넣기」로 넣어 주세요.\n\n' +
            '현대카드처럼 RCS 로 오는 문자는 보낸 사람이 이메일이에요 — 「보낸 사람」은 비워 두고 「승인」으로만 걸러 주세요.\n\n' +
            '자동화 저장이 안 되면 만들어 둔 다른 자동화를 길게 눌러 복제한 뒤 고쳐 보세요.\n\n' +
            '「취소」라고만 보내는 카드는 메시지 포함을 「취소」로 바꾼 자동화를 하나 더 만들어요.'
          }
        />
      </ScrollView>

      <ActionArea row>
        {status === 'connected' ? (
          <Button label="완료" style={styles.action} onPress={leave} />
        ) : status === 'waiting' ? (
          <Button label="다음 결제 때 확인할게요" style={styles.action} onPress={leave} />
        ) : (
          <>
            {onboarding ? (
              <Button label="나중에 할게요" variant="secondary" style={styles.action} onPress={leave} />
            ) : opened ? (
              <Button label="단축어 앱 열기" variant="secondary" style={styles.action} onPress={openShortcuts} />
            ) : null}
            {opened ? (
              <Button label="만들었어요" style={styles.action} onPress={markReady} />
            ) : (
              <Button label="단축어 앱 열기" style={styles.action} onPress={openShortcuts} />
            )}
          </>
        )}
      </ActionArea>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['7xl'] },
  group: { paddingTop: space.md, paddingBottom: space['3xl'] },
  action: { flex: 1 },
  fill: { flex: 1 },
  taps: { padding: space.xl, borderRadius: radius.lg, gap: space.md },
  tap: { alignItems: 'center' },
  tapNo: { width: 22, height: 22, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  radio: { width: 22, height: 22, borderRadius: radius.pill, borderWidth: 1.5 },
});
