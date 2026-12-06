import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Platform, ScrollView, StyleSheet } from 'react-native';

import { useCapture } from '@/entities/capture/store';
import { ISSUERS, notificationCapture, useReviewCount } from '@/features/capture';
import { screenPadding, space } from '@/shared/theme';
import {
  Band,
  ConfirmDialog,
  Note,
  ScreenHeader,
  SectionHeader,
  SettingRow,
  Stack,
  ToggleRow,
} from '@/shared/ui';

const CONFIRMED = ISSUERS.filter((issuer) => issuer.confirmed.sms).map((issuer) => issuer.label);
const GUESSED = ISSUERS.filter((issuer) => !issuer.confirmed.sms).map((issuer) => issuer.label);

export default function CaptureSettings() {
  const enabled = useCapture((s) => s.enabled);
  const disclosed = useCapture((s) => s.disclosed);
  const setEnabled = useCapture((s) => s.setEnabled);
  const agree = useCapture((s) => s.agree);
  const hiddenCount = useCapture((s) => s.hiddenCount);
  const count = useReviewCount();
  const [asking, setAsking] = useState(false);
  const [granted, setGranted] = useState(notificationCapture.isAccessGranted());

  // 권한은 시스템 설정 화면에서 바뀐다. 돌아왔을 때 다시 읽는다.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setGranted(notificationCapture.isAccessGranted());
    });

    return () => sub.remove();
  }, []);

  const turnOn = () => {
    setEnabled(true);
    if (!notificationCapture.isAccessGranted()) notificationCapture.openAccessSettings();
  };

  const onToggle = (on: boolean) => {
    if (!on) return setEnabled(false);
    if (!disclosed) return setAsking(true);

    return turnOn();
  };

  return (
    <>
      <ScreenHeader title="결제 알림 자동기록" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="기록" first />
          <SettingRow
            label="확인함"
            value={count > 0 ? `${count}건` : '없음'}
            onPress={() => router.push('/capture/inbox')}
          />
          <SettingRow label="결제 문자 붙여넣기" onPress={() => router.push('/capture/paste')} />
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="자동으로 읽기" first />
          {notificationCapture.supported ? (
            <>
              <ToggleRow label="결제 알림 읽기" on={enabled && granted} onChange={onToggle} />
              <SettingRow
                label="알림 접근 권한"
                value={granted ? '허용됨' : '허용 필요'}
                divider
                onPress={() => notificationCapture.openAccessSettings()}
              />
              <Note>
                카드 · 은행 · 간편결제 앱의 결제 알림만 읽어요. 문자와 메신저 알림은 읽지 않아요. 읽은
                알림의 원문은 저장하지 않고 금액 · 가맹점 · 시각 · 카드 끝자리만 기록으로 남겨요.
              </Note>
              {hiddenCount > 0 ? (
                <Note>
                  {`Android 가 내용을 가려서 읽지 못한 알림이 ${hiddenCount}건 있어요. Android 15 부터 카드 번호나 인증번호처럼 보이는 숫자가 든 알림은 다른 앱에 내용이 넘어오지 않아요. 빠진 결제는 「결제 문자 붙여넣기」로 넣을 수 있어요.`}
                </Note>
              ) : null}
            </>
          ) : Platform.OS === 'ios' ? (
            <>
              <SettingRow label="단축어로 자동 기록" onPress={() => router.push('/capture/shortcut')} />
              <Note>
                iPhone 은 앱이 다른 앱의 알림이나 문자를 읽을 수 없어요. 단축어 앱의 자동화를 한 번
                만들어 두면 카드 문자가 올 때 내용을 넘겨받아 기록할 수 있어요. 직접 넣으려면 결제
                문자를 복사해 「결제 문자 붙여넣기」에 넣어 주세요.
              </Note>
            </>
          ) : (
            <Note>이 빌드에는 알림을 읽는 기능이 들어 있지 않아요. 결제 문자를 붙여넣어 기록할 수 있어요.</Note>
          )}
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="읽는 방식" first />
          <Note>
            {`지출만 기록해요. 확실한 결제는 바로 내역에 넣고 「자동」으로 표시해요. 애매한 것은 넣은 뒤 확인함에서 물어봐요. 이미 적은 기록과 겹쳐 보이는 것, 원화 금액이 없는 해외 결제, 짝을 못 찾은 취소는 내역에 넣지 않고 확인함에 둬요.`}
          </Note>
          <Note>{`문자 형식을 확인한 곳: ${CONFIRMED.join(' · ')}`}</Note>
          <Note>{`아직 실제 문구로 확인하지 못한 곳: ${GUESSED.join(' · ')}, 그리고 모든 앱 푸시. 읽히면 확인함에서 한 번 물어봐요.`}</Note>
        </Stack>
      </ScrollView>

      <ConfirmDialog
        visible={asking}
        tone="primary"
        title="결제 알림을 읽어도 될까요?"
        message={`카드 · 은행 · 간편결제 앱 ${ISSUERS.length}곳의 알림만 읽어요. 다른 앱의 알림은 기기에서 바로 버려요.\n\n읽은 알림에서 금액 · 가맹점 · 결제 시각 · 카드 끝자리를 꺼내 가계부 기록으로 저장하고, 로그인한 계정의 서버에 올려요. 알림 원문은 저장하지 않아요.\n\n언제든 이 화면에서 끌 수 있어요.`}
        cancelLabel="안 할래요"
        confirmLabel="동의하고 켜기"
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          agree();
          setAsking(false);
          turnOn();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['7xl'] },
  group: { paddingTop: space.md, paddingBottom: space.md },
});
