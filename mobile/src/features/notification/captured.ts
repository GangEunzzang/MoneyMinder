import type { Transaction } from '@/entities/transaction/model';
import { toServerId } from '@/shared/lib/serverId';

const known = new Set<string>();

/** 손으로 적은 기록의 키는 앱이 만든 이름표라 이 앞자리가 없다. */
const AUTO_KEY = /^[cr]1\./;

/** 이 폰이 방금 자동으로 적은 결제. 서버 번호를 받거나 지웠다 되돌려도 다시 나오지 않는다. */
export function capturedNow(now: readonly Transaction[], before: readonly Transaction[]): Transaction[] {
  before.forEach((t) => t.captureKey && known.add(t.captureKey));

  return now.filter((t) => {
    if (!t.captureKey || !AUTO_KEY.test(t.captureKey) || known.has(t.captureKey)) return false;
    known.add(t.captureKey);

    return toServerId(t.id) == null;
  });
}
