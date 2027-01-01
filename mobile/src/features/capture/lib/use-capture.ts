import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useCapture } from '@/entities/capture/store';
import { useSession } from '@/entities/session/store';

import { ALLOWED_PACKAGES } from '../model/patterns';
import { ingestNotification, type Reading } from './ingest';
import { notificationCapture, shortcutInbox } from './native';
import { drainSummary, ingestShortcuts, onStoresHydrated, storesHydrated } from './shortcut-inbox';

function drain(): void {
  for (const n of notificationCapture.drain()) {
    if (ingestNotification(n)?.ok) useCapture.getState().noteAutoArrival();
  }
}

/**
 * Android 에서 쌓인 결제 알림을 내역으로 옮긴다. 앱이 꺼져 있던 동안의 알림은
 * 네이티브 쪽에 쌓여 있다가 앱을 열 때 들어온다.
 */
export function usePaymentCapture(allowed = true): void {
  const enabled = useCapture((s) => s.enabled);
  const [ready, setReady] = useState(storesHydrated);

  useEffect(() => onStoresHydrated(() => setReady(storesHydrated())), []);

  useEffect(() => {
    // 저장된 설정을 읽기 전의 enabled 는 꺼짐이다. 그대로 넘기면 켜 둔 알림 읽기가 꺼진다.
    if (!notificationCapture.supported || !ready) return undefined;

    notificationCapture.setAllowedPackages(ALLOWED_PACKAGES);
    notificationCapture.setEnabled(enabled);
    // 막힌 동안 알림은 네이티브 쪽에 쌓여 있다가 풀리면 들어온다.
    if (!enabled || !allowed) return undefined;

    drain();

    const captured = notificationCapture.onCaptured(drain);
    const resumed = AppState.addEventListener('change', (state) => {
      if (state === 'active') drain();
    });

    return () => {
      captured.remove();
      resumed.remove();
    };
  }, [enabled, allowed, ready]);
}

/**
 * 단축어가 앱을 뒤에서 깨워 넣었으면 그때 띄운 알림은 아무도 못 본다. 앞으로 올 때 모아서 띄운다.
 * 막 켜질 때는 'active' 로 바뀌어도 change 이벤트가 오지 않을 수 있어 뒤(background)일 때만 미룬다.
 */
let unseen: Reading[] = [];

function drainShortcuts(): void {
  if (!storesHydrated()) return;

  unseen = [...unseen, ...ingestShortcuts(shortcutInbox.drain())];
  if (AppState.currentState === 'background') return;

  const summary = drainSummary(unseen);
  unseen = [];
  if (summary) useSession.getState().setFlash(summary);
}

/**
 * iPhone 단축어 동작이 쌓아 둔 결제 문자를 내역으로 옮긴다. 동작은 앱을 띄우지 않고
 * 네이티브 쪽에 쌓아 두기만 한다. 앱을 열거나 앱이 떠 있는 동안 들어오면 넣는다.
 */
export function useShortcutInbox(allowed = true): void {
  useEffect(() => {
    if (!shortcutInbox.supported || !allowed) return undefined;

    drainShortcuts();

    const hydrated = onStoresHydrated(drainShortcuts);
    const queued = shortcutInbox.onQueued(drainShortcuts);
    const resumed = AppState.addEventListener('change', (state) => {
      if (state === 'active') drainShortcuts();
    });

    return () => {
      hydrated();
      queued.remove();
      resumed.remove();
    };
  }, [allowed]);
}
