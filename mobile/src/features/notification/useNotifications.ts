import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useAppState } from '@/entities/app/store';
import { useMissions } from '@/entities/mission/store';
import { useRecurring } from '@/entities/recurring/store';
import { useLedger } from '@/entities/transaction/store';
import {
  onNotificationReceived,
  onNotificationTap,
  onPermissionGranted,
  presentedNotifications,
} from '@/shared/lib/notifications';

import { capturedNow } from './captured';
import { useInbox } from './inbox';
import { notifyAfterRecord } from './instant';
import { rescheduleAll } from './schedule';

/**
 * 알림을 앱에 물린다.
 *
 * - 예약에 영향을 주는 값이 바뀌면 전량 재예약한다 ([[DECISIONS#BD13]])
 * - 알림을 허용하거나 기기 설정에서 켜고 돌아와도 다시 예약한다
 * - 자동으로 적힌 결제도 큰 지출 · 예산 초과를 본다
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
    const again = () => void rescheduleAll().catch(() => undefined);
    const granted = onPermissionGranted(again);
    const resumed = AppState.addEventListener('change', (state) => {
      if (state === 'active') again();
    });

    return () => {
      granted.remove();
      resumed.remove();
    };
  }, []);

  useEffect(
    () =>
      useLedger.subscribe((now, before) => {
        if (now.transactions === before.transactions || !before.hydrated) return;

        capturedNow(now.transactions, before.transactions).forEach((t) => {
          notifyAfterRecord(t).catch(() => undefined);
        });
      }),
    [],
  );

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
