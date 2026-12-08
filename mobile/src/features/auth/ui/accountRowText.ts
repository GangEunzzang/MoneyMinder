import type { Account } from '@/entities/session/store';

/** 게스트에게만 로그인 문을 보인다. 로그인한 사람에게는 줄이 없다 — 로그인했다는 말은 토스트로 한 번만 한다. */
export function accountRowText(account: Account): { title: string; subtitle: string } | null {
  if (account.kind !== 'guest') return null;

  return {
    title: '로그인하면 기록을 안전하게 보관해요',
    subtitle: '로그인 안 하면 앱 삭제 · 폰 교체 때 기록이 사라져요',
  };
}
