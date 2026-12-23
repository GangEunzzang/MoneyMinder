import type { Transaction } from '@/entities/transaction/model';
import { toServerId } from '@/shared/lib/serverId';

const known = new Set<string>();

/** 이 폰이 방금 자동으로 적은 결제. 서버 번호를 받거나 지웠다 되돌려도 다시 나오지 않는다. */
export function capturedNow(now: readonly Transaction[], before: readonly Transaction[]): Transaction[] {
  before.forEach((t) => t.captureKey && known.add(t.captureKey));

  return now.filter((t) => {
    if (!t.captureKey || known.has(t.captureKey)) return false;
    known.add(t.captureKey);

    return toServerId(t.id) == null;
  });
}
