import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { onRenamed } from '@/entities/unsent/store';
import { persistStorage } from '@/shared/lib/storage';

import type { PendingCapture, ReviewReason, ShortcutLogEntry } from './model';

const SEEN_LIMIT = 500;
const SHORTCUT_LOG_LIMIT = 10;

/** 로그아웃한 사람의 자동기록 설정. 같은 사람이 돌아오면 되돌리고, 다른 사람이 들어오면 버린다. */
type Resume = Pick<State, 'enabled' | 'disclosed' | 'unlinked'> & { owner: number };

type State = {
  /** Android 알림 읽기. 사용자가 켜기 전에는 아무것도 읽지 않는다. */
  enabled: boolean;
  /** 무엇을 읽고 어디에 두는지 안내를 보고 동의했다. */
  disclosed: boolean;
  /** 이미 처리한 알림의 키. 같은 알림이 다시 와도 두 번 넣지 않는다. */
  seenKeys: string[];
  pending: PendingCapture[];
  /** captureKey → 확인이 필요한 이유. */
  reviewReasons: Record<string, ReviewReason>;
  /** 결제수단에 묶이지 않은 카드 표시 → 그 카드로 들어온 기록의 captureKey. */
  unlinked: Record<string, string[]>;
  /** Android 가 내용을 가려서 읽지 못한 결제 앱 알림 수. */
  hiddenCount: number;
  /** 링크로 들어온 문자를 누르지 않고 저장한다. 꺼 두면 다른 앱이나 웹이 연 링크가 내역을 채우지 못한다. */
  linkAutoSave: boolean;
  /** 사용자가 단축어 자동화를 다 만들었다고 알린 시각. 첫 문자가 오기 전까지는 연결을 기다린다. */
  shortcutReadyAt: number | null;
  /** 자동으로 받은 결제(iPhone 단축어 · Android 알림)가 마지막으로 들어온 시각. 이것으로 연결을 판단한다. */
  autoLastAt: number | null;
  autoCount: number;
  /** 단축어로 받은 글과 결과. 기기에만 둔다. */
  shortcutLog: ShortcutLogEntry[];
  resume: Resume | null;
};

type Actions = {
  setEnabled: (on: boolean) => void;
  agree: () => void;
  markSeen: (key: string) => void;
  addPending: (item: PendingCapture) => void;
  dropPending: (key: string) => void;
  setReviewReason: (key: string, reason: ReviewReason) => void;
  clearReviewReason: (key: string) => void;
  noteUnlinked: (cardLabel: string, key: string) => void;
  forgetUnlinked: (cardLabel: string) => void;
  noteHidden: () => void;
  setLinkAutoSave: (on: boolean) => void;
  markShortcutReady: () => void;
  noteAutoArrival: (at?: number) => void;
  resetShortcut: () => void;
  noteShortcut: (entry: ShortcutLogEntry) => void;
  /** 기기를 비운다. 켜 둔 설정은 owner 가 돌아올 때까지 맡아 둔다. */
  leave: (owner: number | null) => void;
  /** owner 가 들어왔다. */
  enter: (owner: number) => void;
  wipe: () => void;
};

const initial: State = {
  enabled: false,
  disclosed: false,
  seenKeys: [],
  pending: [],
  reviewReasons: {},
  unlinked: {},
  hiddenCount: 0,
  linkAutoSave: false,
  shortcutReadyAt: null,
  autoLastAt: null,
  autoCount: 0,
  shortcutLog: [],
  resume: null,
};

export const useCapture = create<State & Actions>()(
  persist(
    (set) => ({
      ...initial,

      setEnabled: (enabled) => set({ enabled }),
      agree: () => set({ disclosed: true }),

      markSeen: (key) =>
        set((s) =>
          s.seenKeys.includes(key) ? s : { seenKeys: [key, ...s.seenKeys].slice(0, SEEN_LIMIT) },
        ),

      addPending: (item) =>
        set((s) =>
          s.pending.some((p) => p.captureKey === item.captureKey) ? s : { pending: [item, ...s.pending] },
        ),

      dropPending: (key) => set((s) => ({ pending: s.pending.filter((p) => p.captureKey !== key) })),

      setReviewReason: (key, reason) => set((s) => ({ reviewReasons: { ...s.reviewReasons, [key]: reason } })),

      clearReviewReason: (key) =>
        set((s) => {
          const { [key]: _gone, ...rest } = s.reviewReasons;

          return { reviewReasons: rest };
        }),

      noteUnlinked: (cardLabel, key) =>
        set((s) => {
          const keys = s.unlinked[cardLabel] ?? [];

          return keys.includes(key) ? s : { unlinked: { ...s.unlinked, [cardLabel]: [...keys, key] } };
        }),

      forgetUnlinked: (cardLabel) =>
        set((s) => {
          const { [cardLabel]: _gone, ...rest } = s.unlinked;

          return { unlinked: rest };
        }),

      noteHidden: () => set((s) => ({ hiddenCount: s.hiddenCount + 1 })),

      setLinkAutoSave: (linkAutoSave) => set({ linkAutoSave }),

      markShortcutReady: () => set((s) => ({ shortcutReadyAt: s.shortcutReadyAt ?? Date.now() })),
      noteAutoArrival: (at = Date.now()) =>
        set((s) => ({ autoLastAt: Math.max(s.autoLastAt ?? 0, at), autoCount: s.autoCount + 1 })),
      resetShortcut: () => set({ shortcutReadyAt: null, autoLastAt: null, autoCount: 0 }),
      noteShortcut: (entry) =>
        set((s) => ({ shortcutLog: [entry, ...s.shortcutLog].slice(0, SHORTCUT_LOG_LIMIT) })),

      leave: (owner) =>
        set(({ enabled, disclosed, unlinked, resume }) => ({
          ...initial,
          resume: resume ?? (owner == null ? null : { owner, enabled, disclosed, unlinked }),
        })),

      enter: (owner) =>
        set(({ resume }) => {
          if (!resume) return {};
          if (resume.owner !== owner) return { resume: null };

          const { enabled, disclosed, unlinked } = resume;

          return { enabled, disclosed, unlinked, resume: null };
        }),

      wipe: () => set(initial),
    }),
    { name: 'moneyminder.capture.v1', storage: persistStorage },
  ),
);

onRenamed((kind, from, to) => {
  const field = kind === 'method' ? 'paymentMethodId' : kind === 'transaction' ? 'duplicateOfId' : null;
  if (!field || !useCapture.getState().pending.some((p) => p[field] === from)) return;

  useCapture.setState((s) => ({ pending: s.pending.map((p) => (p[field] === from ? { ...p, [field]: to } : p)) }));
});
