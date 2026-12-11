import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { useCapture } from '@/entities/capture/store';
import type { CaptureSource } from '@/entities/capture/model';
import { PENDING_REASON_LABEL, REVIEW_REASON_LABEL } from '@/entities/capture/model';
import { ingest, type Reading, readMessage, readSharedText, splitMessages } from '@/features/capture';
import { wonUnit } from '@/shared/lib/format';
import { screenPadding, space } from '@/shared/theme';
import {
  ActionArea,
  Band,
  Button,
  ContentBadge,
  Row,
  SectionMessage,
  Text,
  TextButton,
  FormField,
  KeyboardFrame,
  ListRow,
  ScreenHeader,
  SectionHeader,
  Stack,
  TextField,
} from '@/shared/ui';

const SAMPLE = '신한카드(1234)승인 홍*동 12,000원(일시불)12/06 14:30 스타벅스';

function statusOf(reading: Reading): string {
  if (!reading.ok) {
    return reading.reason === 'rejected' ? '결제 알림이 아니에요' : '결제 내용을 읽지 못했어요';
  }

  const { plan } = reading;

  if (plan.action === 'skip') return '이미 기록했어요';
  if (plan.action === 'cancel') return '취소 · 기록해 둔 결제를 지워요';
  if (plan.action === 'pending') return `확인함으로 · ${PENDING_REASON_LABEL[plan.item.reason]}`;

  return plan.reviewReason ? `기록하고 확인함에 표시 · ${REVIEW_REASON_LABEL[plan.reviewReason]}` : '바로 기록해요';
}

function badgeOf(reading: Reading): { label: string; tone: 'positive' | 'brand' | 'neutral' | 'negative' } {
  if (!reading.ok) return { label: '못 읽음', tone: 'negative' };
  const { plan } = reading;
  if (plan.action === 'skip') return { label: '이미 기록', tone: 'neutral' };
  if (plan.action === 'cancel') return { label: '취소', tone: 'neutral' };
  if (plan.action === 'pending') return { label: '확인함으로', tone: 'brand' };

  return { label: plan.reviewReason ? '기록 · 확인 필요' : '바로 기록', tone: 'positive' };
}

const STEPS = ['붙여넣기', '읽은 내용 확인', '저장'] as const;

function Steps({ at }: { at: number }) {
  return (
    <Row gap="md" style={styles.steps}>
      {STEPS.map((label, i) => (
        <ContentBadge key={label} label={`${i + 1} ${label}`} tone={i === at ? 'brand' : i < at ? 'positive' : 'neutral'} />
      ))}
    </Row>
  );
}

function when(occurredAt: string): string {
  return `${Number(occurredAt.slice(5, 7))}월 ${Number(occurredAt.slice(8, 10))}일 ${occurredAt.slice(11, 16)}`;
}

function amountOf(reading: Reading): string | undefined {
  if (!reading.ok) return undefined;

  const { payment } = reading;
  if (payment.amount != null) return wonUnit(payment.amount);

  return payment.foreign ? `${payment.foreign.currency} ${payment.foreign.amount}` : undefined;
}

function summarize(readings: readonly Reading[]): string {
  const count = (pick: (r: Reading) => boolean) => readings.filter(pick).length;
  const inserted = count((r) => r.ok && r.plan.action === 'insert');
  const held = count((r) => r.ok && r.plan.action === 'pending');
  const cancelled = count((r) => r.ok && r.plan.action === 'cancel');

  return [
    inserted > 0 ? `${inserted}건 기록했어요` : null,
    cancelled > 0 ? `${cancelled}건 취소했어요` : null,
    held > 0 ? `${held}건은 확인함에 뒀어요` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

export default function CapturePaste() {
  const params = useLocalSearchParams<{ text?: string; b64?: string; auto?: string; at?: string }>();
  const { text: linkText, b64: linkBase64 } = params;
  const shared = useMemo(() => readSharedText({ text: linkText, b64: linkBase64 }), [linkText, linkBase64]);
  const source: CaptureSource = shared ? 'shortcut' : 'paste';
  const [text, setText] = useState(shared);
  const [done, setDone] = useState<string | null>(null);
  // iOS 의 여러 줄 입력칸은 비워도 늘어난 높이가 남는다. 저장하면 새로 그린다.
  const [round, setRound] = useState(0);
  const linkAutoSave = useCapture((s) => s.linkAutoSave);
  const noteAutoArrival = useCapture((s) => s.noteAutoArrival);
  const wantsAuto = params.auto === '1' && linkAutoSave;
  const arrival = `${params.at ?? ''}|${shared}`;
  const [handled, setHandled] = useState(arrival);
  const [autoFor, setAutoFor] = useState(wantsAuto && shared !== '' ? arrival : null);
  const autoSaved = useRef<string | null>(null);

  const fromAutomation = params.auto === '1' && shared !== '';
  const noted = useRef<string | null>(null);

  useEffect(() => {
    if (!fromAutomation || noted.current === arrival) return;
    noted.current = arrival;
    noteAutoArrival();
  }, [fromAutomation, arrival, noteAutoArrival]);

  // 화면이 떠 있는 채로 다음 문자가 링크로 또 들어온다. 들어올 때마다 새 글로 바꾼다.
  if (shared && handled !== arrival) {
    setHandled(arrival);
    setAutoFor(wantsAuto ? arrival : null);
    setText(shared);
    setDone(null);
  }

  const bodies = useMemo(() => splitMessages(text), [text]);
  const readings = useMemo(
    () => bodies.map((body) => readMessage({ body, receivedAt: new Date() }, source)),
    [bodies, source],
  );

  const actionable = readings.filter((r) => r.ok && r.plan.action !== 'skip');

  const save = () => {
    if (actionable.length === 0) return;

    // 한 건씩 다시 읽으며 넣는다. 앞에서 넣은 것이 뒤의 판단(겹침·취소의 짝)을 바꾼다.
    const applied = bodies.map((body) => ingest({ body, receivedAt: new Date() }, source));

    setDone(summarize(applied) || '새로 넣을 것이 없었어요');
    setText('');
    setRound((n) => n + 1);
  };

  // 단축어가 보낸 글은 화면을 거치지 않고 바로 넣는다. 한 번만 한다.
  useEffect(() => {
    if (!autoFor || autoSaved.current === autoFor || text !== shared) return;

    autoSaved.current = autoFor;
    save();
  });

  return (
    <>
      <ScreenHeader title="문자 붙여넣기" />
      <KeyboardFrame>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Steps at={done ? 2 : readings.length > 0 ? 1 : 0} />
          <Stack gap="md" style={styles.form}>
            <FormField
              label="결제 문자 · 알림 내용"
              trailing={
                text ? null : (
                  <TextButton label="예시 넣어 보기" size="small" onPress={() => setText(SAMPLE)} />
                )
              }
            >
              <TextField
                key={round}
                value={text}
                onChangeText={(next) => {
                  setText(next);
                  setDone(null);
                }}
                placeholder={SAMPLE}
                accessibilityLabel="결제 문자"
                multiline
                autoCorrect={false}
                style={styles.input}
              />
            </FormField>
            <Text variant="label2" color="inkMuted">
              문자 원문은 저장하지 않고 결제 정보만 읽어요 · 여러 건을 한꺼번에 붙여도 돼요
            </Text>
          </Stack>

          {done ? <SectionMessage variant="positive" title="저장했어요" description={done} /> : null}

          {readings.length > 0 ? (
            <>
              <Band />
              <Stack style={styles.group}>
                <SectionHeader title="읽은 내용" meta={`${readings.length}건`} first />
                {readings.map((reading, index) => (
                  <ListRow
                    key={reading.ok ? reading.payment.captureKey : `x${index}`}
                    title={reading.ok ? reading.payment.merchant || '가맹점 없음' : '읽지 못한 글'}
                    subtitle={
                      reading.ok
                        ? `${reading.payment.cardLabel} · ${when(reading.payment.occurredAt)}`
                        : statusOf(reading)
                    }
                    below={
                      <Row gap="md" style={styles.badge}>
                        <ContentBadge {...badgeOf(reading)} />
                        {reading.ok && reading.plan.action !== 'insert' ? (
                          <Text variant="caption1" color="inkMuted" style={styles.fill}>
                            {statusOf(reading)}
                          </Text>
                        ) : null}
                      </Row>
                    }
                    value={amountOf(reading)}
                    dimmed={!reading.ok || reading.plan.action === 'skip'}
                    divider={index > 0}
                  />
                ))}
              </Stack>
            </>
          ) : done ? null : (
            <Stack style={styles.tip}>
              <SectionMessage title="저장 전에 한 번 더 보여 줘요" description="금액이나 결제수단을 잘못 읽으면 확인함에서 고칠 수 있어요. 광고 · 인증번호 문자는 읽지 않아요" />
            </Stack>
          )}
        </ScrollView>

        <ActionArea row={Boolean(done)}>
          {done ? (
            <>
              <Button
                label="확인함 보기"
                variant="secondary"
                style={styles.action}
                onPress={() => router.replace('/capture/inbox')}
              />
              <Button label="닫기" style={styles.action} onPress={() => router.back()} />
            </>
          ) : (
            <Button
              label={actionable.length > 0 ? `${actionable.length}건 넣기` : '넣기'}
              muted={actionable.length === 0}
              onPress={save}
            />
          )}
        </ActionArea>
      </KeyboardFrame>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingTop: space.md, paddingBottom: space['5xl'] },
  form: { paddingBottom: space['4xl'] },
  steps: { flexWrap: 'wrap', paddingBottom: space['3xl'] },
  badge: { paddingTop: space.xs },
  fill: { flex: 1 },
  tip: { paddingTop: space.md },
  group: { paddingBottom: space.md },
  input: { textAlignVertical: 'top' },
  action: { flex: 1 },
});
