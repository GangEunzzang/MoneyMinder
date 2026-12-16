import { create } from 'zustand';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'offline';

export type AccountKind = 'unknown' | 'guest' | 'social' | 'expired' | 'signedOut';

/** provider 는 서버 경로에 쓰는 이름(kakao · naver · google) 그대로다. */
export type Account = { kind: AccountKind; provider?: string; name?: string | null; email?: string | null };

export type Flash = {
  id: number;
  message: string;
  action?: { label: string; onPress: () => void };
};

type State = {
  status: ConnectionStatus;
  account: Account;
  /** 바뀌면 서버와 다시 맞춘다. 로그인 · 로그아웃 직후에 올린다. */
  epoch: number;
  /** 화면을 옮긴 뒤 한 번 띄울 말. */
  flash: Flash | null;
  email: string | null;
  /** 실패 사유. 화면에 그대로 띄워 서버가 왜 안 붙는지 바로 보이게 한다. */
  error: string | null;
  syncedAt: string | null;
};

type Actions = {
  setConnecting: () => void;
  setConnected: (email: string, syncedAt: string) => void;
  setOffline: (error: string) => void;
  setAccount: (account: Account) => void;
  resync: () => void;
  setFlash: (flash: string | Omit<Flash, 'id'> | null) => void;
};

/**
 * 서버 연결은 앱의 부가 상태다. 끊겨도 앱은 로컬 데이터로 계속 돌아가므로
 * persist 하지 않는다 — 다음 실행에서 다시 확인하는 게 맞다.
 */
export const useSession = create<State & Actions>()((set) => ({
  status: 'idle',
  account: { kind: 'unknown' },
  epoch: 0,
  flash: null,
  email: null,
  error: null,
  syncedAt: null,

  setConnecting: () => set({ status: 'connecting', error: null }),
  setConnected: (email, syncedAt) => set({ status: 'connected', email, error: null, syncedAt }),
  setOffline: (error) => set({ status: 'offline', error }),
  setAccount: (account) => set({ account }),
  resync: () => set((s) => ({ epoch: s.epoch + 1 })),
  setFlash: (flash) =>
    set((s) => ({
      flash:
        flash == null
          ? null
          : { id: (s.flash?.id ?? 0) + 1, ...(typeof flash === 'string' ? { message: flash } : flash) },
    })),
}));
