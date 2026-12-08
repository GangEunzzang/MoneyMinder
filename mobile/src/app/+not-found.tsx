import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColors } from '@/shared/theme';
import { EmptyState, IconSearch } from '@/shared/ui';

export default function NotFound() {
  const c = useColors();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <EmptyState
        icon={<IconSearch size={28} color={c.inkMuted} />}
        title="화면을 찾지 못했어요"
        body={'주소가 바뀌었거나 지워진 화면이에요\n홈에서 다시 시작해 주세요'}
        actionLabel="홈으로"
        onAction={() => router.replace('/')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
