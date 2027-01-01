import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Fragment, useEffect } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { useAppState } from '@/entities/app/store';
import { useSession } from '@/entities/session/store';
import { AppUpdateGate, useSyncAllowed } from '@/features/app-update';
import { useKeywordSync, usePaymentCapture, useShortcutInbox } from '@/features/capture';
import { useAwards } from '@/features/mission';
import { notifyBadges, notifyMissionDone, useNotifications } from '@/features/notification';
import { useInvestSync } from '@/features/invest';
import { connectAccount } from '@/features/auth';
import { useServerSync } from '@/features/sync';
import { fontAssets, type Palette, useAccent, usePalette } from '@/shared/theme';
import { DEMO } from '@/shared/lib/api';
import { space } from '@/shared/theme';
import { ErrorScreen, Splash, TAB_BAR_REACH, Toast } from '@/shared/ui';

export { AppErrorScreen as ErrorBoundary } from '@/shared/ui';

export const unstable_settings = { screenErrorBoundary: ErrorScreen };

const FLASH_MS = 2500;
const FLASH_ACTION_MS = 5000;
const AWARDS = { missionDone: notifyMissionDone, badges: notifyBadges };

// 안드로이드는 창 크기 조절 방식을 바꾸지 않도록 iOS 에서만 켠다.
const KeyboardRoot = Platform.OS === 'ios' ? KeyboardProvider : Fragment;

/** 네비게이션 크롬도 앱과 같은 팔레트를 쓴다. 헤더만 회색이면 화면이 두 겹으로 보인다. */
function navTheme(dark: boolean, c: Palette) {
  const base = dark ? DarkTheme : DefaultTheme;

  return {
    ...base,
    colors: { ...base.colors, primary: c.brand, background: c.bg, card: c.bg, text: c.ink, border: c.hair },
  };
}

export default function RootLayout() {
  const dark = useColorScheme() === 'dark';
  const c = usePalette(dark);
  const [fontsLoaded] = useFonts(fontAssets);
  const onboarded = useAppState((s) => s.onboarded);
  const hydrated = useAppState((s) => s.hydrated);
  const accent = useAppState((s) => s.accent);

  useEffect(() => {
    useAccent.getState().setAccent(accent);
  }, [accent]);

  const scheme = useAppState((s) => s.scheme);

  useEffect(() => {
    if (Platform.OS !== 'web') Appearance.setColorScheme(scheme === 'system' ? 'unspecified' : scheme);
  }, [scheme]);

  // 서버가 없어도 로컬 데이터로 계속 그린다. 붙으면 서버 데이터로 덮는다.
  // 강제 업데이트가 걸린 버전은 서버에 올리지도 받지도 않는다.
  const syncAllowed = useSyncAllowed();

  useServerSync(syncAllowed, connectAccount);
  useInvestSync(syncAllowed);
  useNotifications();
  useAwards(AWARDS);
  usePaymentCapture(syncAllowed);
  useShortcutInbox(syncAllowed);
  useKeywordSync(syncAllowed);

  const account = useSession((s) => s.account.kind);
  const onLogin = useSegments()[0] === 'login';
  const ready = fontsLoaded && hydrated;
  const flash = useSession((s) => s.flash);

  useEffect(() => {
    if (!flash) return undefined;

    const timer = setTimeout(
      () => {
        if (useSession.getState().flash?.id === flash.id) useSession.getState().setFlash(null);
      },
      flash.action ? FLASH_ACTION_MS : FLASH_MS,
    );

    return () => clearTimeout(timer);
  }, [flash]);

  // 로그인이 풀린 기기는 게스트로 내려가지 않는다. 다시 로그인할 때까지 기록 화면을 열지 않는다.
  useEffect(() => {
    if (ready && onboarded && !onLogin && (account === 'expired' || account === 'signedOut')) {
      router.replace('/login');
    }
  }, [ready, onboarded, onLogin, account]);

  // 폰트 없이 먼저 그리면 시스템 폰트로 한 프레임 찍혔다가 바뀌어 글자가 튄다.
  // 복원 전에 라우팅하면 온보딩을 끝낸 사람에게 온보딩이 한 번 더 스친다.
  if (!fontsLoaded || !hydrated) return <Splash />;

  return (
    <KeyboardRoot>
      <ThemeProvider value={navTheme(dark, c)}>
        {/* 강제 업데이트면 내비게이터를 그리지 않는다. 뒤로 가기로 빠져나갈 화면이 없다. */}
        <AppUpdateGate>
          {/* 헤더는 화면마다 ScreenHeader 로 그린다. 시안에 네이티브 내비 바가 없다. */}
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
            {/*
             * 온보딩 전후를 guard 로 가른다. 예전처럼 내비게이터 대신 <Redirect> 를 반환하면
             * 온보딩 화면이 마운트될 자리가 없어 라우터가 무한히 다시 그린다.
             */}
            <Stack.Protected guard={!onboarded || DEMO}>
              <Stack.Screen name="onboarding" />
            </Stack.Protected>
            <Stack.Protected guard={onboarded}>
              <Stack.Screen name="(tabs)" />
              {/* 모달이 아니라 화면이다. 안에서 바텀시트를 띄우므로 모달이면 두 겹이 된다. */}
              <Stack.Screen name="add" options={{ animation: 'slide_from_bottom' }} />
            </Stack.Protected>
            <Stack.Screen name="budget-setup" />
            <Stack.Screen name="setup" options={{ gestureEnabled: false }} />
            {/* 처음 쓸 때도, 메뉴에서 로그인할 때도, 로그인이 풀렸을 때도 여기로 온다. */}
            <Stack.Screen name="login" />
          </Stack>
        </AppUpdateGate>
        {/* 모든 화면 위에 띄운다. 화면이 닫히며 내려가는 동안에도 보여야 한다 */}
        {flash ? (
          <Toast key={flash.id} message={flash.message} action={flash.action} offset={TAB_BAR_REACH - space.md} />
        ) : null}
        <StatusBar style="auto" />
      </ThemeProvider>
    </KeyboardRoot>
  );
}
