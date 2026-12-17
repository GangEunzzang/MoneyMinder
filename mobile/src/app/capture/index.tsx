import { router } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { AppState, ScrollView, StyleSheet, View } from 'react-native';

import { useCapture } from '@/entities/capture/store';
import { captureCopy, ISSUERS, notificationCapture, shortcutInbox, useReviewCount } from '@/features/capture';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  Accordion,
  Band,
  Button,
  ConfirmDialog,
  IconBell,
  IconInfoFill,
  IconReceiptLine,
  IconChevronRight,
  IconPhone,
  ListRow,
  SectionMessage,
  Text,
  Note,
  ScreenHeader,
  SectionHeader,
  Stack,
  Toggle,
} from '@/shared/ui';

const CONFIRMED = ISSUERS.filter((issuer) => issuer.confirmed.sms).map((issuer) => issuer.label);
const GUESSED = ISSUERS.filter((issuer) => !issuer.confirmed.sms).map((issuer) => issuer.label);

function Glyph({ children }: { children: ReactNode }) {
  const c = useColors();

  return <View style={[styles.glyph, { backgroundColor: c.brandSoft }]}>{children}</View>;
}

export default function CaptureSettings() {
  const c = useColors();
  const enabled = useCapture((s) => s.enabled);
  const disclosed = useCapture((s) => s.disclosed);
  const setEnabled = useCapture((s) => s.setEnabled);
  const agree = useCapture((s) => s.agree);
  const hiddenCount = useCapture((s) => s.hiddenCount);
  const linked = useCapture((s) => s.autoLastAt != null);
  const shortcutReady = useCapture((s) => s.shortcutReadyAt != null);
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
      <ScreenHeader title={captureCopy(notificationCapture.supported).title} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack gap="xl" style={styles.top}>
          <SectionMessage title="문자 내용을 확인한 뒤 저장해요" description="금액 · 결제처 · 결제수단을 읽고, 맞는지 먼저 보여 줘요" />
          <Button label="결제 문자 붙여넣기" onPress={() => router.push('/capture/paste')} />
        </Stack>
        <ListRow
          leading={<Glyph><IconReceiptLine size={20} color={c.brand} /></Glyph>}
          title="확인함"
          subtitle="읽은 내용을 검토하고 저장해요"
          value={count > 0 ? `${count}건` : '0건'}
          trailing={<IconChevronRight size={16} color={c.inkFaint} />}
          onPress={() => router.push('/capture/inbox')}
        />

        {notificationCapture.supported ? (
          <>
            <Band thin />

            <Stack style={styles.group}>
              <SectionHeader title="기기에서 자동으로 읽기" first />
              <ListRow
                leading={<Glyph><IconBell size={20} color={c.brand} /></Glyph>}
                title="결제 알림 읽기"
                subtitle="고른 카드 · 은행 앱 알림만 읽어요"
                trailing={<Toggle on={enabled && granted} onChange={onToggle} />}
              />
              <ListRow
                leading={<Glyph><IconInfoFill size={20} color={c.brand} /></Glyph>}
                title="설정 · 연결 상태"
                subtitle="읽는 범위 · 알림 접근 · 첫 결제 확인"
                value={!granted ? '허용 필요' : linked ? '연결됨' : '확인 중'}
                valueColor={!granted ? 'caution' : linked ? 'positive' : 'caution'}
                trailing={<IconChevronRight size={16} color={c.inkFaint} />}
                onPress={() => router.push('/capture/android')}
              />
              {hiddenCount > 0 ? (
                <Note>
                  {`알림 ${hiddenCount}건을 읽지 못했어요. Android 15 부터 카드 번호처럼 보이는 숫자가 든 알림은 내용이 가려져요. 빠진 결제는 「결제 문자 붙여넣기」로 넣어 주세요.`}
                </Note>
              ) : null}
            </Stack>
          </>
        ) : shortcutInbox.supported ? (
          <>
            <Band thin />

            <Stack style={styles.group}>
              <SectionHeader title="기기에서 자동으로 읽기" first />
              <ListRow
                leading={<Glyph><IconPhone size={20} color={c.brand} /></Glyph>}
                title="iPhone 단축어"
                subtitle="카드 문자를 넘겨받아 기록 · 설정 방법"
                value={linked ? '연결됨' : shortcutReady ? '확인 중' : '설정 전'}
                valueColor={linked ? 'positive' : shortcutReady ? 'caution' : 'inkMuted'}
                trailing={<IconChevronRight size={16} color={c.inkFaint} />}
                onPress={() => router.push('/capture/shortcut')}
              />
            </Stack>
          </>
        ) : null}

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader title="읽는 범위" first />
          <Text variant="label1Reading" color="inkSoft">
            {shortcutInbox.supported
              ? '지출 결제만 기록해요. 원문은 서버에 보내지 않고, 단축어로 받은 글만 최근 10건을 이 폰에 남겨요.'
              : '지출 결제만 기록해요. 알림 원문은 저장하지 않아요.'}
          </Text>
          <Accordion
            title="어떻게 읽나요?"
            description={`확실한 결제는 바로 내역에 넣고 「자동」으로 표시해요. 이미 적은 기록과 겹쳐 보이는 것, 원화 금액이 없는 해외 결제, 짝을 못 찾은 취소는 확인함에 둬요.\n\n문자 형식을 확인한 곳: ${CONFIRMED.join(' · ')}\n아직 실제 문자로 확인하지 못한 곳: ${GUESSED.join(' · ')} — 이곳의 결제는 확인함에서 한 번 물어봐요.`}
          />
        </Stack>
      </ScrollView>

      <ConfirmDialog
        visible={asking}
        tone="primary"
        title="결제 알림을 읽어도 될까요?"
        message={`카드 · 은행 · 간편결제 앱 ${ISSUERS.length}곳의 알림만 읽어요. 다른 앱의 알림은 기기에서 바로 버려요.\n\n읽은 알림에서 금액 · 가맹점 · 결제 시각 · 카드 끝자리를 꺼내 가계부 기록으로 저장해요. 기록은 계정의 서버에 올라가요. 알림 원문은 저장하지 않아요.\n\n이 화면에서 언제든 끌 수 있어요.`}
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
  top: { paddingTop: space.xl, paddingBottom: space.md },
  glyph: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
