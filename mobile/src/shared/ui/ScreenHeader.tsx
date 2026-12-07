import { router } from 'expo-router';
import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space, useColors } from '../theme';
import { IconButton } from './Button';
import { Row } from './layout';
import { IconChevronLeft } from './solar-icons';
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
}: {
  title: string;
  /** 제목 글자 자리에 놓을 것. 화면 이름은 `title` 이 낭독용으로 계속 맡는다. */
  center?: ReactNode;
  right?: ReactNode;
  onBack?: () => void;
  /** display 는 탭 최상위 화면. 왼쪽 제목, 뒤로 가기 없음. */
  variant?: 'normal' | 'display';
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();

  if (variant === 'display') {
    return (
      <Row between gap="4xl" style={[styles.bar, styles.compact, { paddingTop: insets.top + space.lg }]}>
        <Text variant="headline1" weight="bold" color="inkStrong" numberOfLines={1} style={styles.display}>
          {title}
        </Text>
        <Row gap="3xl">{right}</Row>
      </Row>
    );
  }

  return (
    <View style={[styles.bar, styles.normal, { paddingTop: insets.top + space['3xl'] }]}>
      {center ? (
        <View accessibilityRole="header" accessibilityLabel={title} style={styles.center}>
          {center}
        </View>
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
  normal: { minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  display: { flex: 1, paddingHorizontal: space.xs },
  title: { width: '64%', textAlign: 'center' },
  center: { marginVertical: -space.sm },
  side: { position: 'absolute', height: 36, alignItems: 'center', justifyContent: 'center' },
  left: { left: space.lg },
  right: { right: space['3xl'] },
});
