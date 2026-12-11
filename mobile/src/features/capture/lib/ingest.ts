import type { CaptureSource, PendingCapture } from '@/entities/capture/model';
import { useCapture } from '@/entities/capture/store';
import { useCategoryStore } from '@/entities/category/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { useLedger } from '@/entities/transaction/store';

import { type ParsedPayment, type ParseFailure, parsePayment, type RawMessage } from '../model/parse';
import { type CapturePlan, pendingToTransaction, planCapture } from '../model/plan';
import type { CapturedNotification } from './native';
import { currentKeywords } from './keywords';

export type Reading =
  | { ok: false; reason: ParseFailure }
  | { ok: true; payment: ParsedPayment; plan: CapturePlan };

/** 읽고 어떻게 할지 정하기만 한다. 아무것도 쓰지 않는다. */
export function readMessage(raw: RawMessage, source: CaptureSource): Reading {
  const parsed = parsePayment(raw);
  if (!parsed.ok) return { ok: false, reason: parsed.reason };

  const capture = useCapture.getState();
  const plan = planCapture(parsed.payment, source, {
    transactions: useLedger.getState().transactions,
    methods: usePaymentMethods.getState().methods,
    categories: useCategoryStore.getState().categories,
    seenKeys: capture.seenKeys,
    pendingKeys: capture.pending.map((p) => p.captureKey),
    keywords: currentKeywords(),
  });

  return { ok: true, payment: parsed.payment, plan };
}

export function applyPlan(payment: ParsedPayment, plan: CapturePlan): void {
  const capture = useCapture.getState();
  const ledger = useLedger.getState();
  const key = payment.captureKey;

  if (plan.action === 'insert') {
    ledger.add(plan.transaction);
    if (plan.reviewReason) capture.setReviewReason(key, plan.reviewReason);
    if (plan.unlinkedCard) capture.noteUnlinked(plan.unlinkedCard, key);
  }

  if (plan.action === 'pending') capture.addPending(plan.item);
  if (plan.action === 'cancel') ledger.remove(plan.targetId);

  if (plan.action !== 'pending') capture.markSeen(key);
}

export function ingest(raw: RawMessage, source: CaptureSource): Reading {
  const reading = readMessage(raw, source);
  if (reading.ok) applyPlan(reading.payment, reading.plan);

  return reading;
}

/** 가려진 알림은 읽을 내용이 없다. 못 읽었다는 것만 세어 둔다. */
export function ingestNotification(n: CapturedNotification): Reading | null {
  if (n.redacted) {
    useCapture.getState().noteHidden();

    return null;
  }

  return ingest(
    { sender: n.packageName, title: n.title, body: n.text, receivedAt: new Date(n.postedAt), receivedAtExact: true },
    'notification',
  );
}

/** 내역 밖에 둔 것을 사용자가 넣기로 했다. 해외 결제는 사용자가 적은 원화 금액으로 넣는다. */
export function acceptPending(item: PendingCapture, amount = item.amount): void {
  if (amount == null || amount <= 0) return;

  useLedger.getState().add(pendingToTransaction(item, amount));
  dismissPending(item);
}

/** 넣지 않는다. 같은 알림이 다시 와도 묻지 않게 키는 남긴다. */
export function dismissPending(item: PendingCapture): void {
  const capture = useCapture.getState();

  capture.dropPending(item.captureKey);
  capture.markSeen(item.captureKey);
}

export function confirmReview(transactionId: string, captureKey: string | null): void {
  useLedger.getState().markReviewed(transactionId);
  if (captureKey) useCapture.getState().clearReviewReason(captureKey);
}

/**
 * 카드 표시를 결제수단에 묶고, 그 카드로 이미 들어온 기록에도 결제수단을 채운다.
 */
export function linkCard(cardLabel: string, methodId: string): void {
  const capture = useCapture.getState();
  const ledger = useLedger.getState();
  const keys = new Set(capture.unlinked[cardLabel] ?? []);

  usePaymentMethods.getState().linkAlias(methodId, cardLabel);

  for (const t of ledger.transactions) {
    if (t.captureKey && keys.has(t.captureKey) && t.paymentMethodId == null) {
      ledger.update(t.id, { paymentMethodId: methodId });
    }
  }

  capture.forgetUnlinked(cardLabel);
}
