import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useAppState } from '@/entities/app/store';
import { useMissions } from '@/entities/mission/store';
import { useRecurring } from '@/entities/recurring/store';
import { onNotificationReceived, onNotificationTap, presentedNotifications } from '@/shared/lib/notifications';

import { useInbox } from './inbox';

import { rescheduleAll } from './schedule';

/**
 * 알림을 앱에 물린다.
 *
 * - 예약에 영향을 주는 값이 바뀌면 전량 재예약한다 ([[DECISIONS#BD13]])
 * - 알림을 누르면 실어 보낸 경로로 이동한다
 * - 받은 알림은 알림 목록에 남긴다
 */
export function useNotifications(): void {
  const notify = useAppState((s) => s.notify);
  const remindHour = useMissions((s) => s.remindHour);
  const recurrings = useRecurring((s) => s.items);

  useEffect(() => {
    rescheduleAll().catch(() => undefined);
  }, [notify, remindHour, recurrings]);

  useEffect(() => {
    const tap = onNotificationTap((route) => router.push(route));
    const received = onNotificationReceived((n) => useInbox.getState().add(n));

    return () => {
      tap.remove();
      received.remove();
    };
  }, []);

  useEffect(() => {
    const collect = () =>
      presentedNotifications()
        .then((list) => list.forEach((n) => useInbox.getState().add(n)))
        .catch(() => undefined);

    collect();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') collect();
    });

    return () => sub.remove();
  }, []);
}
