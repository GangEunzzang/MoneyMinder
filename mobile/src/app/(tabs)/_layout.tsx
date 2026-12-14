import { Tabs } from 'expo-router';
import { useEffect } from 'react';

import { useSession } from '@/entities/session/store';
import { useAutoRecord } from '@/features/recurring';
import { useShareGroupsSync } from '@/features/together';
import { FAB, TabBar, Toast } from '@/shared/ui';

const FLASH_MS = 2500;

export default function TabsLayout() {
  useAutoRecord();
  useShareGroupsSync();

  const flash = useSession((s) => s.flash);

  useEffect(() => {
    if (!flash) return undefined;

    const timer = setTimeout(() => useSession.getState().setFlash(null), FLASH_MS);

    return () => clearTimeout(timer);
  }, [flash]);

  return (
    <>
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={(props) => <TabBar state={props.state} navigation={props.navigation} />}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="history" />
        <Tabs.Screen name="mission" />
        <Tabs.Screen name="invest" />
        <Tabs.Screen name="settings" />
      </Tabs>
      {/* 탭 바와 기록 버튼 위에 띄운다 */}
      {flash ? <Toast message={flash} offset={FAB * 2} /> : null}
    </>
  );
}
