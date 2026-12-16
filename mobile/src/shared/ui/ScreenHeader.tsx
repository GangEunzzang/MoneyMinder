import { router } from 'expo-router';
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space, useColors } from '../theme';
import { IconButton } from './Button';
import { Row } from './layout';
import { IconCaretDown, IconChevronLeft } from './solar-icons';
import { Text } from './Text';

/**
 * 네이티브 내비게이션 바를 쓰지 않는다. iOS 26 은 back 버튼을 유리 캡슐로 그려
 * 디자인 시스템과 다른 크롬이 얹힌다.
 */
export function ScreenHeader({
  title,
  center,
  right,
  onBack,
  variant = 'normal',
  onPressTitle,
}: {
  title: string;
  /** 제목 글자 자리에 놓을 것. 화면 이름을 읽어 주는 일은 넣는 쪽이 맡는다. */
  center?: ReactNode;
  right?: ReactNode;
  onBack?: () => void;
  /** display 는 탭 최상위 화면. 왼쪽 제목, 뒤로 가기 없음. */
  variant?: 'normal' | 'display';
  onPressTitle?: () => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();

  if (variant === 'display') {
    return (
      <Row between gap="4xl" style={[styles.bar, styles.compact, { paddingTop: insets.top + space.lg }]}>
        {onPressTitle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${title}, 바꾸기`}
            hitSlop={8}
            onPress={onPressTitle}
            style={styles.display}
          >
            <Row gap="xs">
              <Text variant="headline1" weight="bold" color="inkStrong" numberOfLines={1} style={styles.shrink}>
                {title}
              </Text>
              <IconCaretDown size={20} color={c.ink} />
            </Row>
          </Pressable>
        ) : (
          <Text variant="headline1" weight="bold" color="inkStrong" numberOfLines={1} style={styles.display}>
            {title}
          </Text>
        )}
        <Row gap="3xl" style={styles.actions}>
          {right}
        </Row>
      </Row>
    );
  }

  return (
    <View style={[styles.bar, styles.normal, { paddingTop: insets.top + space['3xl'] }]}>
      {center ? (
        <View style={styles.center}>{center}</View>
      ) : (
        <Text variant="headline2" weight="bold" color="inkStrong" numberOfLines={1} style={styles.title}>
          {title}
        </Text>
      )}
      <View style={[styles.side, styles.left, { top: insets.top + space.lg }]}>
        <IconButton
          label="뒤로"
          onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
        >
          <IconChevronLeft size={24} color={c.ink} />
        </IconButton>
      </View>
      {right ? (
        <Row gap="3xl" style={[styles.side, styles.right, { top: insets.top + space.lg }]}>
          {right}
        </Row>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: space['3xl'], paddingBottom: space['3xl'] },
  compact: { paddingBottom: space.lg },
  // 단추가 없는 탭도 단추 높이만큼 잡아야 탭을 옮길 때 제목이 위아래로 튀지 않는다.
  actions: { minHeight: 36 },
  normal: { minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  display: { flex: 1, paddingHorizontal: space.xs },
  shrink: { flexShrink: 1 },
  title: { width: '64%', textAlign: 'center' },
  center: { marginVertical: -space.sm },
  side: { position: 'absolute', height: 36, alignItems: 'center', justifyContent: 'center' },
  left: { left: space.lg },
  right: { right: space['3xl'] },
});
