import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import {
  Image,
  type ImageSourcePropType,
  Linking,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { radius, screenPadding, space, useColors } from '@/shared/theme';
import type { ShortcutLogEntry, ShortcutOutcome } from '@/entities/capture/model';
import { useCapture } from '@/entities/capture/store';
import { useSession } from '@/entities/session/store';
import { PUSH_TRIGGER } from '@/features/capture';
import {
  Accordion,
  ActionArea,
  Band,
  Button,
  ContentBadge,
  ListRow,
  Row,
  ScreenHeader,
  SectionHeader,
  SectionMessage,
  Segmented,
  Stack,
  Text,
  TextButton,
  ToggleRow,
} from '@/shared/ui';

const ACTION = '머니마인더에 결제 기록';

type Trigger = 'sms' | 'push';
type Status = 'idle' | 'waiting' | 'connected';
type Step = { title: string; hint?: string; image?: ImageSourcePropType };

const PICK_ACTION: Step = {
  title: '아래 검색에 「머니」를 치고 「결제 기록」을 눌러요',
  hint: '누르면 바로 저장돼요',
};
const DONE: Step = {
  title: `「${ACTION}」이 보이면 끝이에요`,
  hint: '이제 결제 문자가 오면 저절로 받아 둬요',
};

const STEPS: Record<Trigger, Step[]> = {
  sms: [
    { title: '아래 가운데 「자동화」를 눌러요', image: require('../../../assets/images/shortcut-guide/sms-1.webp') },
    {
      title: '「새로운 자동화」를 눌러요',
      hint: '이미 자동화가 있으면 오른쪽 위 ＋를 눌러요',
      image: require('../../../assets/images/shortcut-guide/sms-2.webp'),
    },
    { title: '「메시지」를 골라요', image: require('../../../assets/images/shortcut-guide/sms-3.webp') },
    { title: '「메시지 포함 내용」을 눌러요', image: require('../../../assets/images/shortcut-guide/sms-4.webp') },
    {
      title: '「승인」이라고 쓰고 「완료」를 눌러요',
      hint: '「보낸 사람」은 그대로 두세요',
      image: require('../../../assets/images/shortcut-guide/sms-5.webp'),
    },
    { title: '「즉시 실행」을 골라요', image: require('../../../assets/images/shortcut-guide/sms-6.webp') },
    { title: '오른쪽 위 「다음」을 눌러요', image: require('../../../assets/images/shortcut-guide/sms-7.webp') },
    { ...PICK_ACTION, image: require('../../../assets/images/shortcut-guide/sms-8.webp') },
    { ...DONE, image: require('../../../assets/images/shortcut-guide/sms-9.webp') },
  ],
  push: [
    { title: '아래 가운데 「자동화」를 눌러요' },
    { title: '「새로운 자동화」를 눌러요', hint: '이미 자동화가 있으면 오른쪽 위 ＋를 눌러요' },
    { title: '「알림」을 고르고 카드 앱을 골라요' },
    { title: '「즉시 실행」을 고르고 「다음」을 눌러요' },
    PICK_ACTION,
    {
      title: '토스 · 카카오페이는 「카드 앱」도 골라요',
      hint: '만든 자동화를 다시 열어 골라요. 안 고르면 결제를 못 읽어요',
    },
    { ...DONE, hint: '이제 결제 알림이 오면 저절로 받아 둬요' },
  ],
};

const SHOT_RATIO = 591 / 720;

const TRIGGERS: { value: Trigger; label: string }[] = [
  { value: 'sms', label: '카드 문자' },
  { value: 'push', label: '카드 앱 알림' },
];

const OUTCOME: Record<ShortcutOutcome, { label: string; tone: 'positive' | 'brand' | 'neutral' | 'negative' }> = {
  recorded: { label: '기록됨', tone: 'positive' },
  cancelled: { label: '취소 반영', tone: 'positive' },
  review: { label: '확인 필요', tone: 'brand' },
  duplicate: { label: '이미 기록', tone: 'neutral' },
  unread: { label: '못 읽음', tone: 'negative' },
};

const UNREAD_REASON: Record<string, string> = {
  'no-issuer': '자동화의 머니마인더 칸에서 「카드 앱」을 골라 주세요',
  'no-amount': '금액을 못 찾았어요',
  'not-payment': '결제 문구가 없어요',
  rejected: '결제가 아닌 글이에요',
  empty: '빈 글이 왔어요',
};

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

function StepPager({ steps }: { steps: Step[] }) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const pageWidth = width - screenPadding * 2;
  const pager = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);
  const step = steps[page];
  const go = (next: number) => {
    pager.current?.scrollTo({ x: next * pageWidth, animated: true });
    setPage(next);
  };

  return (
    <Stack gap="md">
      <Row between>
        <Text variant="label1" weight="bold" color="brand">
          {`${page + 1}/${steps.length}`}
        </Text>
        <Row gap="md">
          {page > 0 ? <TextButton label="이전" size="small" color="inkMuted" onPress={() => go(page - 1)} /> : null}
          {page < steps.length - 1 ? <TextButton label="다음" size="small" onPress={() => go(page + 1)} /> : null}
        </Row>
      </Row>
      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={({ nativeEvent }) => setPage(Math.round(nativeEvent.contentOffset.x / pageWidth))}
      >
        {steps.map((s, i) => (
          <View
            key={s.title}
            style={[styles.page, { width: pageWidth }]}
            accessibilityElementsHidden={page !== i}
            importantForAccessibility={page !== i ? 'no-hide-descendants' : 'auto'}
          >
            {s.image ? (
              <Image
                source={s.image}
                style={[styles.shot, { width: pageWidth, height: pageWidth * SHOT_RATIO, borderColor: c.line }]}
                resizeMode="cover"
                accessibilityIgnoresInvertColors
              />
            ) : null}
          </View>
        ))}
      </ScrollView>
      <Stack gap="xs">
        <Text variant="headline" color="inkStrong">
          {step.title}
        </Text>
        {step.hint ? (
          <Text variant="label1" color="inkMuted">
            {step.hint}
          </Text>
        ) : null}
      </Stack>
    </Stack>
  );
}

function StepList({ steps }: { steps: Step[] }) {
  const c = useColors();

  return (
    <View style={[styles.taps, { backgroundColor: c.fillSoft }]}>
      {steps.map((step, i) => (
        <Row key={step.title} gap="md" style={styles.tap}>
          <View style={[styles.tapNo, { backgroundColor: c.bg }]}>
            <Text variant="caption1" weight="bold" color="brand">
              {i + 1}
            </Text>
          </View>
          <Stack gap="xs" style={styles.fill}>
            <Text variant="label1" weight="bold" color="inkStrong">
              {step.title}
            </Text>
            {step.hint ? (
              <Text variant="caption1" color="inkMuted">
                {step.hint}
              </Text>
            ) : null}
          </Stack>
        </Row>
      ))}
    </View>
  );
}

export default function CaptureShortcut() {
  const { first, trigger: asked } = useLocalSearchParams<{ first?: string; trigger?: Trigger }>();
  const onboarding = first === '1';
  const linkAutoSave = useCapture((s) => s.linkAutoSave);
  const setLinkAutoSave = useCapture((s) => s.setLinkAutoSave);
  const readyAt = useCapture((s) => s.shortcutReadyAt);
  const lastAt = useCapture((s) => s.autoLastAt);
  const count = useCapture((s) => s.autoCount);
  const markReady = useCapture((s) => s.markShortcutReady);
  const reset = useCapture((s) => s.resetShortcut);
  const log = useCapture((s) => s.shortcutLog);
  const [trigger, setTrigger] = useState<Trigger>(PUSH_TRIGGER && asked !== 'sms' ? 'push' : 'sms');
  const [opened, setOpened] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const status: Status = lastAt ? 'connected' : readyAt ? 'waiting' : 'idle';
  const leave = () => (onboarding ? router.replace('/') : router.back());
  const openShortcuts = () => {
    setOpened(true);
    open('shortcuts://');
  };

  const message =
    status === 'connected'
      ? ({ variant: 'positive', title: '연결됐어요', description: '결제마다 받아 두고 앱을 열면 내역에 넣어요' } as const)
      : status === 'waiting'
        ? ({ variant: 'cautionary', title: '첫 결제를 기다리는 중', description: '들어오면 「연결됐어요」로 바뀌어요' } as const)
        : ({
            variant: 'info',
            title: '단축어 앱에서 한 번만 만들어요',
            description: 'iPhone 은 앱이 자동화를 대신 만들 수 없어서, 한 번만 직접 만들어요',
          } as const);
  const connectedNote =
    status === 'connected' ? `${stamp(lastAt!)} 에 받았어요 · 지금까지 ${count}건` : undefined;
  // 연결되면 받은 결과를 보러 온다. 안내는 접어 둔다.
  const guideOpen = status !== 'connected' || showGuide;

  const recent =
    log.length > 0 ? (
      <>
        <Band thin />
        <SectionHeader title="최근 받은 결제" meta="누르면 받은 글을 복사해요" first />
        <View>
          {log.map((entry) => (
            <LogRow key={`${entry.at}-${entry.text}`} entry={entry} />
          ))}
        </View>
      </>
    ) : null;

  return (
    <>
      <ScreenHeader title="카드 결제 자동 기록" onBack={onboarding ? leave : undefined} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack gap="md" style={styles.group}>
          <SectionMessage {...message} />
          {status !== 'idle' ? (
            <Row gap="lg">
              {status === 'connected' ? (
                <TextButton
                  label={showGuide ? '설정 방법 접기' : '설정 방법 보기'}
                  size="small"
                  onPress={() => setShowGuide(!showGuide)}
                />
              ) : null}
              <TextButton label="처음부터 다시 설정" size="small" color="inkMuted" onPress={reset} />
            </Row>
          ) : null}
        </Stack>

        {connectedNote ? (
          <Text variant="label2" color="positive" style={styles.note}>
            {connectedNote}
          </Text>
        ) : null}

        {status === 'connected' ? recent : null}

        {guideOpen && status === 'connected' && log.length > 0 ? <Band thin /> : null}
        {guideOpen ? (
          <Stack gap="xl" style={styles.group}>
            {PUSH_TRIGGER ? <Segmented items={TRIGGERS} value={trigger} onChange={setTrigger} /> : null}
            {trigger === 'sms' ? <StepPager steps={STEPS.sms} /> : <StepList steps={STEPS.push} />}
          </Stack>
        ) : null}

        {status === 'connected' ? null : recent}

        <Band thin />

        <ToggleRow
          label="링크로 받은 결제 바로 저장"
          hint="자동화로 받은 결제는 늘 바로 저장해요"
          on={linkAutoSave}
          onChange={setLinkAutoSave}
        />

        <Band thin />

        <Accordion
          title="왜 자동화는 직접 만드나요?"
          description="iPhone 은 문자 · 결제를 읽는 자동화를 앱이 대신 만들지 못하게 막아 두었어요. 그래서 다른 가계부 앱도 모두 이 한 번은 직접 만들어요. 대신 「머니마인더에 결제 기록」이 단축어 앱에 이미 들어 있어서 고르기만 하면 돼요."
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
  note: { paddingBottom: space.md },
  page: { overflow: 'hidden' },
  shot: { borderRadius: radius.lg, borderWidth: 1 },
  taps: { padding: space.xl, borderRadius: radius.lg, gap: space.md },
  tap: { alignItems: 'flex-start' },
  tapNo: { width: 22, height: 22, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
