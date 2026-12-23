import { toAppCategoryId } from '@/entities/category/serverCode';
import type { Recurring } from '@/entities/recurring/model';
import type { ServerRecurring } from '@/shared/lib/api';
import { toDateKey } from '@/shared/lib/format';

/** 기록한 달을 알려 주지 않는 서버면 결제일이 지난 달을 이미 기록한 것으로 본다. */
function recordedMonth(server: ServerRecurring, today: Date): string | null {
  if (server.lastRecordedMonth !== undefined) return server.lastRecordedMonth;

  return server.settledThisMonth ? toDateKey(today).slice(0, 7) : null;
}

export function toAppRecurring(server: ServerRecurring, today: Date = new Date()): Recurring {
  return {
    id: String(server.recurringId),
    name: server.name,
    amount: server.amount,
    cycleDay: server.cycleDay,
    categoryId: toAppCategoryId(server.categoryCode),
    paymentMethodId: server.paymentMethodId == null ? null : String(server.paymentMethodId),
    autoRecord: server.autoRecord,
    remindBeforeDays: server.remindBeforeDays,
    lastRecordedMonth: recordedMonth(server, today),
    recordFrom: server.recordFrom ?? null,
  };
}
