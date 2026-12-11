import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { radius, screenPadding, space, useColors } from '@/shared/theme';
import { useCapture } from '@/entities/capture/store';
import {
  Accordion,
  ActionArea,
  Band,
  Button,
  ContentBadge,
  IconBadge,
  IconBell,
  IconCard,
  IconCircleCheckFill,
  IconPhone,
  type IconProps,
  ListRow,
  ProgressTracker,
  Row,
  ScreenHeader,
  SectionMessage,
  Stack,
  Text,
  TextButton,
  ToggleRow,
  type TrackerStep,
} from '@/shared/ui';

const ACTION = '머니마인더에 결제 기록';

type Trigger = 'sms' | 'wallet' | 'push';
type Status = 'idle' | 'waiting' | 'connected';
type Tap = { before?: string; target: string; after?: string };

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
    badge: '추천',
    taps: [
      { before: '아래 「자동화」 탭 → ', target: '새로운 자동화', after: ' 또는 +' },
      { target: '메시지' },
      { target: '메시지 포함 내용', after: '에 승인 입력' },
      { target: '즉시 실행', after: ' → 다음' },
      { target: ACTION, after: ' 고르기' },
    ],
  },
  {
    key: 'wallet',
    title: 'Apple Pay',
    hint: '애플페이 결제 · 금액이 정확하게 와요',
    Icon: IconCard,
    taps: [
      { before: '아래 「자동화」 탭 → ', target: '새로운 자동화', after: ' 또는 +' },
      { target: '지갑' },
      { before: '쓰는 ', target: '카드', after: ' 고르기' },
      { target: '즉시 실행', after: ' → 다음' },
      { target: ACTION, after: ' 고르기' },
    ],
  },
  {
    key: 'push',
    title: '카드 앱 알림',
    hint: '앱 알림만 오는 카드 · iOS 27 부터',
    Icon: IconBell,
    taps: [
      { before: '아래 「자동화」 탭 → ', target: '새로운 자동화', after: ' 또는 +' },
      { target: '알림' },
      { before: '카드 · 은행 ', target: '앱', after: ' 고르기' },
      { target: '즉시 실행', after: ' → 다음' },
      { target: ACTION, after: ' 고르기' },
    ],
  },
];

// 「알림」 트리거는 iOS 27 단축어부터 있다.
const PUSH_TRIGGER = Platform.OS === 'ios' && Number.parseInt(String(Platform.Version), 10) >= 27;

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
  const [trigger, setTrigger] = useState<Trigger>('sms');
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
          {TRIGGERS.map((t) => {
            const on = t.key === trigger;
            const off = t.key === 'push' && !PUSH_TRIGGER;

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
                dimmed={off}
                trailing={
                  <Row gap="sm">
                    {t.badge ? <ContentBadge label={t.badge} tone="brand" /> : null}
                    {off ? null : on ? (
                      <IconCircleCheckFill size={22} color={c.brand} />
                    ) : (
                      <View style={[styles.radio, { borderColor: c.lineStrong }]} />
                    )}
                  </Row>
                }
                onPress={off ? undefined : () => setTrigger(t.key)}
              />
            );
          })}
        </View>
      ),
    },
    {
      id: 'automate',
      label: '단축어 앱에서 다섯 번 누르기',
      state: status === 'idle' ? 'todo' : 'done',
      children: (
        <Stack gap="md">
          <TapList taps={picked.taps} />
          <Text variant="caption1" color="inkMuted">
            {`「${ACTION}」은 머니마인더를 깔면 단축어 앱에 이미 들어 있어요`}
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
            : '결제하면 여기서 저절로 확인돼요 · 앱을 열 필요 없어요'}
        </Text>
      ),
    },
  ];

  const message =
    status === 'connected'
      ? ({ variant: 'positive', title: '연결됐어요', description: '결제할 때마다 앱을 열지 않아도 기록돼요' } as const)
      : status === 'waiting'
        ? ({ variant: 'cautionary', title: '첫 결제를 기다리는 중', description: '들어오면 「연결됐어요」로 바뀌어요' } as const)
        : ({ variant: 'info', title: '자동화 하나면 끝나요', description: '머니마인더 동작은 이미 단축어 앱에 들어 있어요 · 1분' } as const);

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

        <Band thin />

        <ToggleRow
          label="받은 결제 바로 저장"
          hint="꺼져 있으면 확인함에서 한 번 보고 저장해요"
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
            '현대카드처럼 RCS 로 오는 문자는 보낸 사람이 이메일이에요 — 「보낸 사람」은 비워 두고 「승인」으로만 걸러 주세요.\n\n' +
            '자동화 저장이 안 되면 만들어 둔 다른 자동화를 길게 눌러 복제한 뒤 고쳐 보세요.\n\n' +
            '「취소」라고만 보내는 카드는 메시지 포함을 「취소」로 바꾼 자동화를 하나 더 만들어요. 빠진 결제는 「문자 붙여넣기」로 넣어 주세요.'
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
