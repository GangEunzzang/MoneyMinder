import { billingDateIn, occurrenceKey, type Recurring, unrecordedMonths } from '@/entities/recurring/model';
import type { NewTransaction } from '@/entities/transaction/model';
import { toDateKey } from '@/shared/lib/format';

export type PendingRecord = {
  recurringId: string;
  month: string;
  transaction: NewTransaction;
};

/**
 * 자동기록 대상을 거래로 변환한다. 실제 쓰기는 하지 않는다 —
 * 순수 함수로 두어야 "무엇이 기록될지"를 테스트로 못박을 수 있다.
 *
 * 날짜는 오늘이 아니라 결제일로 찍는다. 앱을 몇 달 만에 열어도
 * 내역은 실제로 돈이 빠져나간 날에 남아야 하기 때문.
 */
export function pendingAutoRecords(items: readonly Recurring[], today: Date): PendingRecord[] {
  return items.flatMap((r) =>
    unrecordedMonths(r, today).map((month) => ({
      recurringId: r.id,
      month,
      transaction: {
        type: 'expense' as const,
        amount: r.amount,
        categoryId: r.categoryId,
        paymentMethodId: r.paymentMethodId,
        merchant: r.name,
        memo: '',
        date: toDateKey(billingDateIn(month, r.cycleDay)),
        autoRecorded: true,
        source: 'recurring' as const,
        captureKey: occurrenceKey(r.id, month),
      },
    })),
  );
}

/**
 * 기기가 직접 자동기록해도 되는가. 서버에 붙었으면 서버가 기록하고 도장도 서버가 찍는다 —
 * 기기가 같이 기록하면 새로 깐 기기에서 같은 달이 두 번 들어간다.
 * 연결을 확인하는 중에는 기다린다.
 */
export function recordsLocally(status: 'idle' | 'connecting' | 'connected' | 'offline'): boolean {
  return status === 'offline';
}
