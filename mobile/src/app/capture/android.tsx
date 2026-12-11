import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, ScrollView, StyleSheet } from 'react-native';

import { useCapture } from '@/entities/capture/store';
import { ISSUERS, notificationCapture } from '@/features/capture';
import { DEMO } from '@/shared/lib/api';
import { screenPadding, space } from '@/shared/theme';
import {
  Accordion,
  ActionArea,
  Band,
  Button,
  ProgressTracker,
  ScreenHeader,
  SectionMessage,
  Stack,
  Text,
  ToggleRow,
  type TrackerStep,
} from '@/shared/ui';

type Status = 'idle' | 'waiting' | 'connected';

// 웹 데모에는 알림 읽기 모듈이 없다. 시스템 설정 화면 대신 허용한 것으로 친다.
const SIMULATE = DEMO && !notificationCapture.supported;

function stamp(at: number) {
  const d = new Date(at);
  const pad = (n: number) => String(n).padStart(2, '0');

  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function CaptureAndroid() {
  const { first } = useLocalSearchParams<{ first?: string }>();
  const onboarding = first === '1';
  const enabled = useCapture((s) => s.enabled);
  const disclosed = useCapture((s) => s.disclosed);
  const setEnabled = useCapture((s) => s.setEnabled);
  const agree = useCapture((s) => s.agree);
  const lastAt = useCapture((s) => s.autoLastAt);
  const count = useCapture((s) => s.autoCount);
  const hiddenCount = useCapture((s) => s.hiddenCount);
  const [granted, setGranted] = useState(() => (SIMULATE ? disclosed : notificationCapture.isAccessGranted()));

  // 권한은 시스템 설정 화면에서 바뀐다. 돌아오면 다시 읽어 다음 단계로 넘긴다.
  useEffect(() => {
    if (SIMULATE) return undefined;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setGranted(notificationCapture.isAccessGranted());
    });

    return () => sub.remove();
  }, []);

  const on = enabled && granted;
  const status: Status = on && lastAt ? 'connected' : on ? 'waiting' : 'idle';
  const leave = () => (onboarding ? router.replace('/') : router.back());

  const allow = () => {
    agree();
    setEnabled(true);
    if (SIMULATE) return setGranted(true);
    if (!notificationCapture.isAccessGranted()) notificationCapture.openAccessSettings();
  };

  const steps: TrackerStep[] = [
    {
      id: 'scope',
      label: '읽는 범위 확인',
      state: disclosed ? 'done' : 'active',
      children: (
        <Stack gap="xs">
          <Text variant="label2" color="inkMuted">
            {`카드 · 은행 · 간편결제 앱 ${ISSUERS.length}곳의 결제 알림만 읽어요 · 다른 앱 알림은 기기에서 바로 버려요`}
          </Text>
          <Text variant="caption1" color="inkSoft">
            {ISSUERS.map((issuer) => issuer.label).join(' · ')}
          </Text>
        </Stack>
      ),
    },
    {
      id: 'grant',
      label: '알림 접근 허용',
      state: granted ? 'done' : disclosed ? 'active' : 'todo',
      children: (
        <Text variant="label2" color={granted ? 'positive' : 'inkMuted'}>
          {granted ? '허용됐어요' : '설정 화면에서 「머니마인더」를 켜고 돌아오면 저절로 넘어가요'}
        </Text>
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
            : '결제 알림이 오면 여기서 저절로 확인돼요 · 앱을 열 필요 없어요'}
        </Text>
      ),
    },
  ];

  const message =
    status === 'connected'
      ? ({ variant: 'positive', title: '연결됐어요', description: '결제 알림이 오면 앱을 열지 않아도 기록돼요' } as const)
      : status === 'waiting'
        ? ({ variant: 'cautionary', title: '첫 결제 알림을 기다리는 중', description: '들어오면 「연결됐어요」로 바뀌어요' } as const)
        : ({ variant: 'info', title: '한 번 허용하면 끝나요', description: '카드 앱 결제 알림을 읽어 알아서 기록해요 · 30초' } as const);

  return (
    <>
      <ScreenHeader title="카드 결제 자동 기록" onBack={onboarding ? leave : undefined} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack style={styles.group}>
          <SectionMessage {...message} />
        </Stack>

        <ProgressTracker steps={steps} />

        {disclosed ? (
          <>
            <Band thin />
            <ToggleRow
              label="결제 알림 읽기"
              hint="끄면 그때부터 읽지 않아요"
              on={on}
              onChange={(next) => (next ? allow() : setEnabled(false))}
            />
          </>
        ) : null}

        {hiddenCount > 0 ? (
          <Stack style={styles.group}>
            <SectionMessage
              variant="cautionary"
              title={`알림 ${hiddenCount}건은 내용이 가려졌어요`}
              description="Android 15 부터 카드 번호처럼 보이는 숫자가 든 알림은 가려져요 · 빠진 결제는 「문자 붙여넣기」로"
            />
          </Stack>
        ) : null}

        <Band thin />

        <Accordion
          title="어떻게 움직이나요?"
          description="확실한 결제는 바로 내역에 들어가고 「자동」으로 표시돼요. 애매한 것 · 겹쳐 보이는 것 · 짝 없는 취소는 확인함으로 가요. 알림 원문은 저장하지 않고 금액 · 가맹점 · 시각 · 카드 끝자리만 남겨요."
        />
        <Accordion
          divider
          title="안 될 때"
          description={
            '카드 앱의 결제 알림이 꺼져 있으면 읽을 게 없어요 — 카드 앱 설정에서 결제 알림을 켜 주세요.\n\n' +
            '삼성 휴대폰은 절전 때문에 멈출 수 있어요 — 설정 → 배터리 → 백그라운드 사용 제한 → 「절전 예외 앱」에 머니마인더를 넣어 주세요.\n\n' +
            '문자로만 결제를 알려 주는 카드는 「문자 붙여넣기」로 넣어 주세요.'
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
            ) : null}
            <Button
              label={disclosed ? (granted ? '다시 켜기' : '알림 접근 허용하러 가기') : '동의하고 켜기'}
              style={styles.action}
              onPress={allow}
            />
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
});
