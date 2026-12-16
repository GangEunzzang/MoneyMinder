import { useCapture } from '@/entities/capture/store';
import { useCategoryStore } from '@/entities/category/store';
import { usePaymentMethods } from '@/entities/payment-method/store';
import { useLedger } from '@/entities/transaction/store';

import { splitMessages } from '../model/parse';
import { ingest, type Reading } from './ingest';
import type { QueuedShortcut } from './native';

/**
 * 단축어 동작이 넘긴 글을 붙여넣기와 같은 규칙으로 넣는다. 사용자가 만든 자동화에서만 오는 길이라
 * 링크용 「바로 저장」 스위치를 묻지 않는다.
 */
export function ingestShortcuts(items: readonly QueuedShortcut[]): Reading[] {
  const readings: Reading[] = [];

  for (const { text, at } of items) {
    for (const body of splitMessages(text)) {
      readings.push(ingest({ body, receivedAt: new Date(at), receivedAtExact: true }, 'shortcut'));
    }
    useCapture.getState().noteAutoArrival(at);
  }

  return readings;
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
