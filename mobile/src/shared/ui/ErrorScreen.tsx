import type { ErrorBoundaryProps } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useColors } from '../theme';
import { ScreenHeader } from './ScreenHeader';
import { ErrorState } from './ScreenState';

function Broken({ retry }: Pick<ErrorBoundaryProps, 'retry'>) {
  return (
    <ErrorState
      title="화면을 열지 못했어요"
      body={'기록은 그대로 있어요\n다시 시도해 주세요'}
      onRetry={() => void retry()}
    />
  );
}

/** 앱 전체가 그려지지 않을 때. 내비게이터가 없어 돌아갈 화면이 없다. */
export function AppErrorScreen({ retry }: ErrorBoundaryProps) {
  const c = useColors();

  return (
    <View style={[styles.fill, { backgroundColor: c.bg }]}>
      <Broken retry={retry} />
    </View>
  );
}

/** 화면 하나가 그려지지 않을 때. 나머지 화면은 살아 있어 뒤로 갈 수 있다. */
export function ErrorScreen({ retry }: ErrorBoundaryProps) {
  const c = useColors();

  return (
    <View style={[styles.fill, { backgroundColor: c.bg }]}>
      <ScreenHeader title="" />
      <Broken retry={retry} />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
