import { useCapture } from '@/entities/capture/store';
import { useCategoryStore } from '@/entities/category/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { useLedger } from '@/entities/transaction/store';

import type { ShortcutOutcome } from '@/entities/capture/model';

import { splitMessages } from '../model/parse';
import { ISSUERS } from '../model/patterns';
import { ingest, type Reading } from './ingest';
import type { QueuedShortcut } from './native';

/**
 * 단축어 동작이 넘긴 글을 붙여넣기와 같은 규칙으로 넣는다. 사용자가 만든 자동화에서만 오는 길이라
 * 링크용 「바로 저장」 스위치를 묻지 않는다.
 */
export function ingestShortcuts(items: readonly QueuedShortcut[]): Reading[] {
  const readings: Reading[] = [];

  for (const { text, at, app } of items) {
    // 고른 카드 앱은 Android 알림의 보낸 앱처럼 카드사를 정한다.
    const sender = ISSUERS.find((issuer) => issuer.id === app)?.packages[0];

    for (const body of splitMessages(text)) {
      const reading = ingest({ sender, body, receivedAt: new Date(at), receivedAtExact: true }, 'shortcut');
      readings.push(reading);
      useCapture.getState().noteShortcut({ at, text: body, ...outcomeOf(reading) });
    }
    useCapture.getState().noteAutoArrival(at);
  }

  return readings;
}

function outcomeOf(reading: Reading): { outcome: ShortcutOutcome; reason?: string } {
  if (!reading.ok) return { outcome: 'unread', reason: reading.reason };

  switch (reading.plan.action) {
    case 'skip':
      return { outcome: 'duplicate' };
    case 'pending':
      return { outcome: 'review' };
    case 'cancel':
      return { outcome: 'cancelled' };
    case 'insert':
      return { outcome: reading.plan.reviewReason ? 'review' : 'recorded' };
  }
}

/** 앱을 열 때 넣은 결과를 한 줄로 알린다. 넣은 것이 없으면 알리지 않는다. */
export function drainSummary(readings: readonly Reading[]): string | null {
  const outcomes = readings.map((reading) => outcomeOf(reading).outcome);
  const count = (outcome: ShortcutOutcome) => outcomes.filter((o) => o === outcome).length;
  const review = count('review');
  const recorded = count('recorded') + review;
  const cancelled = count('cancelled');

  if (recorded > 0) {
    const tail = [review > 0 ? `${review}건은 확인해 주세요` : '', cancelled > 0 ? `취소 ${cancelled}건 반영` : '']
      .filter(Boolean)
      .join(' · ');

    return tail ? `결제 ${recorded}건을 기록했어요 · ${tail}` : `결제 ${recorded}건을 기록했어요`;
  }

  return cancelled > 0 ? `결제 취소 ${cancelled}건을 반영했어요` : null;
}

const STORES = [useCapture, useLedger, usePaymentMethods, useCategoryStore] as const;

/** 저장된 내역 · 본 키를 다 읽기 전에 넣으면 겹침을 못 보고, 늦게 읽힌 값이 넣은 것을 덮는다. */
export function storesHydrated(): boolean {
  return STORES.every((store) => store.persist.hasHydrated());
}

export function onStoresHydrated(listener: () => void): () => void {
  const subs = STORES.map((store) => store.persist.onFinishHydration(listener));

  return () => subs.forEach((unsubscribe) => unsubscribe());
}
