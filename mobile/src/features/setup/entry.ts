import type { AccountKind, ConnectionStatus } from '@/entities/session/store';

export type SetupEntry = 'wait' | 'ask' | 'skip';

/** 서버와 맞추기 전에는 처음 온 사람인지 알 수 없다. 묻고 나서 저장하면 쓰던 예산을 덮는다. */
export function setupEntry(now: {
  status: ConnectionStatus;
  account: AccountKind;
  used: boolean;
  waitedLong: boolean;
}): SetupEntry {
  // 로그인 직후에는 앞 계정에서 맞춘 상태가 잠깐 남아 있다.
  const synced = now.status === 'connected' && now.account !== 'unknown';

  if (synced) return now.used ? 'skip' : 'ask';
  if (now.status === 'offline' || now.waitedLong) return 'ask';

  return 'wait';
}
