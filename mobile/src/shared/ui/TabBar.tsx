import { useRouter } from 'expo-router';
import { type ComponentType } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, shadow, space, useColors } from '../theme';
import { PressOverlay } from './interaction';
import {
  IconChartFill,
  IconChartLine,
  IconFlameFill,
  IconFlameLine,
  IconGrid,
  IconGridFill,
  IconHomeFill,
  IconHomeLine,
  IconPlus,
  type IconProps,
  IconReceiptFill,
  IconReceiptLine,
} from './solar-icons';
import { Text } from './Text';

type IconCmp = ComponentType<IconProps>;

type Props = {
  state: { index: number; routes: { key: string; name: string }[] };
  navigation: { navigate: (name: string) => void };
};

const TABS: { name: string; label: string; Icon: IconCmp; ActiveIcon: IconCmp }[] = [
  { name: 'index', label: '홈', Icon: IconHomeLine, ActiveIcon: IconHomeFill },
  { name: 'history', label: '내역', Icon: IconReceiptLine, ActiveIcon: IconReceiptFill },
  { name: 'mission', label: '미션', Icon: IconFlameLine, ActiveIcon: IconFlameFill },
  { name: 'invest', label: '투자', Icon: IconChartLine, ActiveIcon: IconChartFill },
  { name: 'settings', label: '전체', Icon: IconGrid, ActiveIcon: IconGridFill },
];

/** 하단 내비 위에 떠 있는 기록 버튼의 지름. 탭 화면은 이만큼 아래를 비운다. */
export const FAB = 48;

const BAR = 56;

/** 기록 버튼은 기록을 보는 탭에만 둔다. 다른 탭에서는 금액 · 메뉴를 가린다. */
const FAB_TABS = new Set(['index', 'history']);

/** 안전 영역 위로 탭 바와 기록 버튼이 차지하는 높이. 화면 아래에 뜨는 알림은 이보다 위에 둔다. */
export const TAB_BAR_REACH = BAR + FAB + space['3xl'];

export function TabBar({ state, navigation }: Props) {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const activeName = state.routes[state.index]?.name;
  const withFab = activeName != null && FAB_TABS.has(activeName);

  const renderTab = ({ name, label, Icon, ActiveIcon }: (typeof TABS)[number]) => {
    const active = activeName === name;
    const Glyph = active ? ActiveIcon : Icon;

    return (
      <Pressable
        key={name}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        style={styles.tab}
        onPress={() => navigation.navigate(name)}
      >
        {({ pressed }) => (
          <>
            <PressOverlay pressed={pressed} strength="light" />
            <Glyph size={24} color={active ? c.brand : c.inactive} />
            <Text variant="caption2" weight="medium" color={active ? 'brand' : 'inactive'}>
              {label}
            </Text>
          </>
        )}
      </Pressable>
    );
  };

  return (
    // 버튼이 부모 영역 밖에 있으면 iOS 가 터치를 주지 않는다. 뿌리를 위로 늘리고 빈 곳의 터치는 흘려보낸다.
    <View pointerEvents="box-none" style={styles.root}>
      {withFab ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="기록하기"
          onPress={() => router.push('/add')}
          style={[styles.fab, shadow.raised, { backgroundColor: c.brandFill }]}
        >
          {({ pressed }) => (
            <>
              <PressOverlay pressed={pressed} strength="strong" radius={radius.pill} />
              <IconPlus size={22} color={c.onColor} />
            </>
          )}
        </Pressable>
      ) : (
        <View pointerEvents="none" style={styles.fab} />
      )}
      <View
        style={[
          styles.wrap,
          { paddingBottom: insets.bottom, backgroundColor: c.surface, borderTopColor: c.line },
        ]}
      >
        <View style={styles.bar}>{TABS.map(renderTab)}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderTopWidth: 1 },
  root: { marginTop: -(FAB + space['3xl']) },
  fab: {
    alignSelf: 'flex-end',
    marginRight: space['4xl'],
    marginBottom: space['3xl'],
    width: FAB,
    height: FAB,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: { flexDirection: 'row', alignItems: 'center', height: BAR },
  tab: {
    flex: 1,
    height: BAR,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xxs,
  },
});
