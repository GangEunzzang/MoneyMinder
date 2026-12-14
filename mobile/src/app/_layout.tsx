import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { useAppState } from '@/entities/app/store';
import { AppUpdateGate, useSyncAllowed } from '@/features/app-update';
import { usePaymentCapture } from '@/features/capture';
import { useNotifications } from '@/features/notification';
import { useInvestSync } from '@/features/invest';
import { useServerSync } from '@/features/sync';
import { fontAssets, palette } from '@/shared/theme';
import { Splash } from '@/shared/ui';

/** 네비게이션 크롬도 앱과 같은 팔레트를 쓴다. 헤더만 회색이면 화면이 두 겹으로 보인다. */
function navTheme(dark: boolean) {
  const c = dark ? palette.dark : palette.light;
  const base = dark ? DarkTheme : DefaultTheme;

  return {
    ...base,
    colors: { ...base.colors, primary: c.violet, background: c.bg, card: c.bg, text: c.ink, border: c.hair },
  };
}

export default function RootLayout() {
  const dark = useColorScheme() === 'dark';
  const c = dark ? palette.dark : palette.light;
  const [fontsLoaded] = useFonts(fontAssets);
  const onboarded = useAppState((s) => s.onboarded);
  const hydrated = useAppState((s) => s.hydrated);

  // 서버가 없어도 로컬 데이터로 계속 그린다. 붙으면 서버 데이터로 덮는다.
  // 강제 업데이트가 걸린 버전은 서버에 올리지도 받지도 않는다.
  const syncAllowed = useSyncAllowed();

  useServerSync(syncAllowed);
  useInvestSync(syncAllowed);
  useNotifications();
  usePaymentCapture(syncAllowed);

  const pathname = usePathname();
  const ready = fontsLoaded && hydrated;

  useEffect(() => {
    if (!ready || onboarded) return;
    if (['/onboarding', '/login', '/budget-setup'].includes(pathname)) return;

    const id = setTimeout(() => router.replace('/onboarding'), 0);
    return () => clearTimeout(id);
  }, [ready, onboarded, pathname]);

  // 폰트 없이 먼저 그리면 시스템 폰트로 한 프레임 찍혔다가 바뀌어 글자가 튄다.
  // 복원 전에 라우팅하면 온보딩을 끝낸 사람에게 온보딩이 한 번 더 스친다.
  if (!fontsLoaded || !hydrated) return <Splash />;

  return (
    <ThemeProvider value={navTheme(dark)}>
      {/* 강제 업데이트면 내비게이터를 그리지 않는다. 뒤로 가기로 빠져나갈 화면이 없다. */}
      <AppUpdateGate>
        {/* 헤더는 화면마다 ScreenHeader 로 그린다. 시안에 네이티브 내비 바가 없다. */}
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
          {/*
           * 온보딩 전후를 guard 로 가른다. 예전처럼 내비게이터 대신 <Redirect> 를 반환하면
           * 온보딩 화면이 마운트될 자리가 없어 라우터가 무한히 다시 그린다.
           */}
          <Stack.Protected guard={!onboarded}>
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="login" />
          </Stack.Protected>
          <Stack.Protected guard={onboarded}>
            <Stack.Screen name="(tabs)" />
            {/* 모달이 아니라 화면이다. 안에서 바텀시트를 띄우므로 모달이면 두 겹이 된다. */}
            <Stack.Screen name="add" options={{ animation: 'slide_from_bottom' }} />
          </Stack.Protected>
          {/* 예산 설정은 온보딩의 마지막 단계이자 설정의 "월 예산"이다. 어느 쪽에서도 닿아야 한다. */}
          <Stack.Screen name="budget-setup" />
        </Stack>
      </AppUpdateGate>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
