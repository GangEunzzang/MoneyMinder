import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useCapture } from '@/entities/capture/store';

import { ALLOWED_PACKAGES } from '../model/patterns';
import { ingest } from './ingest';
import { notificationCapture } from './native';

function drain(): void {
  for (const n of notificationCapture.drain()) {
    ingest(
      {
        sender: n.packageName,
        title: n.title,
        body: n.text,
        receivedAt: new Date(n.postedAt),
        receivedAtExact: true,
      },
      'notification',
    );
  }
}

/**
 * Android 에서 쌓인 결제 알림을 내역으로 옮긴다. 앱이 꺼져 있던 동안의 알림은
 * 네이티브 쪽에 쌓여 있다가 앱을 열 때 들어온다.
 */
export function usePaymentCapture(): void {
  const enabled = useCapture((s) => s.enabled);

  useEffect(() => {
    if (!notificationCapture.supported) return undefined;

    notificationCapture.setAllowedPackages(ALLOWED_PACKAGES);
    notificationCapture.setEnabled(enabled);
    if (!enabled) return undefined;

    drain();

    const captured = notificationCapture.onCaptured(drain);
    const resumed = AppState.addEventListener('change', (state) => {
      if (state === 'active') drain();
    });

    return () => {
      captured.remove();
      resumed.remove();
    };
  }, [enabled]);
}
