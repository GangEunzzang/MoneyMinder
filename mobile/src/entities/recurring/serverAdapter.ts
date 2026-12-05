import { toAppCategoryId } from '@/entities/category/serverCode';
import type { Recurring } from '@/entities/recurring/model';
import type { ServerRecurring } from '@/shared/lib/api';
import { toDateKey } from '@/shared/lib/format';

/** 이번 달 도장은 서버가 찍는다. 여기서 되살리지 않으면 새로 깐 기기가 같은 달을 한 번 더 기록한다. */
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
    lastRecordedMonth: server.settledThisMonth ? toDateKey(today).slice(0, 7) : null,
  };
}
