import { useEffect, useRef } from 'react';

import { useRecurring } from '@/entities/recurring/store';
import { useSession } from '@/entities/session/store';
import { useLedger } from '@/entities/transaction/store';

import { pendingAutoRecords, recordsLocally } from '../model/auto-record';

/**
 * 서버에 닿지 못했을 때만 밀린 고정지출을 기기에서 반영한다. 닿았으면 동기화가 서버에 맡긴다.
 * 회차 열쇠를 달아 두어 나중에 올려도 서버가 이미 적은 회차와 겹치지 않는다.
 */
export function useAutoRecord() {
  const status = useSession((s) => s.status);
  const done = useRef(false);

  useEffect(() => {
    if (done.current || !recordsLocally(status)) return;
    done.current = true;

    const { items, markRecorded } = useRecurring.getState();
    const { add, transactions } = useLedger.getState();
    const recorded = new Set(transactions.map((t) => t.captureKey));

    for (const pending of pendingAutoRecords(items, new Date())) {
      if (!recorded.has(pending.transaction.captureKey ?? null)) add(pending.transaction);
      markRecorded(pending.recurringId, pending.month);
    }
  }, [status]);
}
