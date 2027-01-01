import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { edited, registerSender } from '@/entities/unsent/store';
import { api } from '@/shared/lib/api';
import { persistStorage } from '@/shared/lib/storage';
import { type Accent, DEFAULT_ACCENT } from '@/shared/theme';

const NICKNAME_MAX = 20;
export const NICKNAME_ID = 'nickname';

/** 반쪽 난 이모지를 남기지 않고 서버가 받는 길이로 자른다. */
export function shortNickname(name: string): string {
  if (name.length <= NICKNAME_MAX) return name;

  return name
    .slice(0, NICKNAME_MAX)
    .replace(/[\uD800-\uDBFF]$/, '')
    .replace(/\u200D+$/, '');
}

type State = {
  /** 온보딩을 끝냈는지. 첫 실행 판정의 유일한 기준이다. */
  onboarded: boolean;
  /** persist 복원 전에는 어디로 보낼지 알 수 없다. 복원 전 라우팅을 막는 신호. */
  hydrated: boolean;
  /**
   * 예산 초과를 이미 알린 달(YYYY-MM). 초과 상태는 달이 끝날 때까지 이어지므로
   * 이걸 남기지 않으면 홈에 들어올 때마다 같은 경고가 뜬다.
   */
  budgetAlerted: string[];
  /** 완주를 이미 알린 회차(`미션id:회차키`). 축하 화면을 열기 전에는 완주가 계속 참이다. */
  missionAlerted: string[];
  /** 프로필. 로그인이 붙기 전까지는 로컬에만 있다. */
  nickname: string;
  email: string;
  bio: string;
  /** 알림 스위치. 키는 화면과 1:1이라 새 알림이 생기면 여기만 늘린다. */
  notify: Record<NotifyKey, boolean>;
  accent: Accent;
  /** 밝기. system 이면 기기 설정을 따른다. */
  scheme: 'system' | 'light' | 'dark';
  /** 최근 고른 색. 색 고르기 줄 앞쪽에 먼저 보인다. */
  recentColors: string[];
  /** 홈의 「시작 준비」. 셋업을 거치지 않은 기존 사용자는 null 이라 보이지 않는다. */
  setup: { goal: boolean; hidden: boolean } | null;
};

export type NotifyKey =
  | 'noSpendRemind'
  | 'missionDone'
  | 'badge'
  | 'budgetOver'
  | 'weekly'
  | 'bigSpend'
  | 'marketing';

type Actions = {
  complete: () => void;
  reset: () => void;
  alertBudget: (ym: string) => void;
  alertMission: (key: string) => void;
  editProfile: (patch: Partial<Pick<State, 'nickname' | 'email' | 'bio'>>) => void;
  setNotify: (key: NotifyKey, on: boolean) => void;
  setAccent: (accent: Accent) => void;
  setScheme: (scheme: 'system' | 'light' | 'dark') => void;
  rememberColor: (color: string) => void;
  setSetup: (patch: Partial<NonNullable<State['setup']>>) => void;
};

export const useAppState = create<State & Actions>()(
  persist(
    (set) => ({
      onboarded: false,
      hydrated: false,
      budgetAlerted: [],
      missionAlerted: [],
      nickname: '머니',
      email: '',
      bio: '',
      notify: {
        noSpendRemind: true,
        missionDone: true,
        badge: true,
        budgetOver: true,
        weekly: false,
        bigSpend: false,
        marketing: false,
      },
      accent: DEFAULT_ACCENT,
      recentColors: [],
      setup: null,
      scheme: 'system',
      complete: () => set((s) => ({ onboarded: true, setup: s.setup ?? { goal: false, hidden: false } })),
      reset: () => set({ onboarded: false }),
      alertBudget: (ym) =>
        set((s) => (s.budgetAlerted.includes(ym) ? s : { budgetAlerted: [...s.budgetAlerted, ym] })),
      alertMission: (key) =>
        set((s) => (s.missionAlerted.includes(key) ? s : { missionAlerted: [...s.missionAlerted, key] })),

      editProfile: (patch) => {
        set(patch);
        if (patch.nickname) void edited('profile', NICKNAME_ID);
      },

      setNotify: (key, on) => set((s) => ({ notify: { ...s.notify, [key]: on } })),
      setSetup: (patch) => set((s) => ({ setup: { goal: false, hidden: false, ...s.setup, ...patch } })),
      setAccent: (accent) => set({ accent }),
      setScheme: (scheme) => set({ scheme }),
      rememberColor: (color) =>
        set((s) => ({ recentColors: [color, ...s.recentColors.filter((x) => x !== color)].slice(0, 8) })),
    }),
    {
      name: 'moneyminder.app.v1',
      storage: persistStorage,
      partialize: ({ onboarded, budgetAlerted, missionAlerted, nickname, email, bio, notify, accent, scheme, recentColors, setup }) => ({
        recentColors,
        setup,
        onboarded,
        budgetAlerted,
        missionAlerted,
        nickname,
        email,
        bio,
        notify,
        accent,
        scheme,
      }),
      onRehydrateStorage: () => () => useAppState.setState({ hydrated: true }),
    },
  ),
);

registerSender('profile', {
  send: async () => {
    await api.users.changeNickname(shortNickname(useAppState.getState().nickname));
  },
  exists: () => true,
});
