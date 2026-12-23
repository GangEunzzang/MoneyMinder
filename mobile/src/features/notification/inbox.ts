import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { onRecordsCleared, resetWithAccount } from '@/entities/unsent/store';
import { DEMO } from '@/shared/lib/api';
import { dismissPresented, type NotificationRoute } from '@/shared/lib/notifications';
import { persistStorage } from '@/shared/lib/storage';

export type InboxItem = {
  id: string;
  title: string;
  body: string;
  route?: NotificationRoute;
  at: number;
  read: boolean;
};

const KEEP = 100;
const HOUR = 3_600_000;

type State = {
  items: InboxItem[];
  add: (item: Omit<InboxItem, 'read'>) => void;
  readAll: () => void;
};

export const useInbox = create<State>()(
  persist(
    (set) => ({
      items: [],
      add: (item) =>
        set((s) =>
          s.items.some((i) => i.id === item.id)
            ? s
            : { items: [{ ...item, read: false }, ...s.items].slice(0, KEEP) },
        ),
      readAll: () => set((s) => ({ items: s.items.map((i) => ({ ...i, read: true })) })),
    }),
    { name: 'moneyminder.inbox.v1', storage: persistStorage },
  ),
);

resetWithAccount(useInbox);
onRecordsCleared(() => {
  useInbox.setState(useInbox.getInitialState(), true);
  dismissPresented().catch(() => undefined);
});

export const useUnread = () => useInbox((s) => s.items.some((i) => !i.read));

function demoItems(now: number): Omit<InboxItem, 'read'>[] {
  return [
    { id: 'd1', title: '오늘 무지출 지키는 중', body: '자기 전까지 이대로면 연속 4일째예요', route: '/mission', at: now - 2 * HOUR },
    { id: 'd2', title: '내일 넷플릭스 자동기록', body: '17,000원 · 고정 지출', route: '/recurring', at: now - 9 * HOUR },
    { id: 'd3', title: '큰 지출이 기록됐어요', body: '128,000원 · 남은 예산을 확인해 보세요', route: '/monthly', at: now - 30 * HOUR },
    { id: 'd4', title: '미션 완주!', body: '주 3일 무지출 목표를 채웠어요', route: '/mission', at: now - 72 * HOUR },
    { id: 'd5', title: '11월 결산이 나왔어요', body: '지난달보다 82,000원 덜 썼어요', route: '/monthly', at: now - 192 * HOUR },
  ];
}

// 데모는 서버도 실제 알림도 없어서, 목록이 비지 않게 예시를 채운다.
useInbox.persist.onFinishHydration(() => {
  if (DEMO && useInbox.getState().items.length === 0) {
    demoItems(Date.now()).forEach((i) => useInbox.getState().add(i));
  }
});
