import { useEffect, useRef } from 'react';

import { useRecurring } from '@/entities/recurring/store';
import { useSession } from '@/entities/session/store';
import { useLedger } from '@/entities/transaction/store';

import { pendingAutoRecords, recordsLocally } from '../model/auto-record';

/**
 * 서버에 닿지 못했을 때만 밀린 고정지출을 기기에서 반영한다. 닿았으면 동기화가 서버에 맡긴다.
 * 멱등성은 lastRecordedMonth가 보장하므로 여러 번 호출돼도 중복되지 않는다.
 */
export function useAutoRecord() {
  const status = useSession((s) => s.status);
  const done = useRef(false);

  useEffect(() => {
    if (done.current || !recordsLocally(status)) return;
    done.current = true;

    const { items, markRecorded } = useRecurring.getState();
    const { add } = useLedger.getState();

    for (const pending of pendingAutoRecords(items, new Date())) {
      add(pending.transaction, { leaveToServer: true });
      markRecorded(pending.recurringId, pending.month);
    }
  }, [status]);
}
