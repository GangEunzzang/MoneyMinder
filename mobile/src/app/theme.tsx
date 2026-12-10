import { ScrollView, StyleSheet, useColorScheme, View } from 'react-native';

import { useAppState } from '@/entities/app/store';
import { ACCENTS, palettes, radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  Band,
  Button,
  Chip,
  IconCheck,
  ListRow,
  Row,
  ScreenHeader,
  SectionHeader,
  Segmented,
  Stack,
  Text,
} from '@/shared/ui';

export default function ThemeScreen() {
  const c = useColors();
  const accent = useAppState((s) => s.accent);
  const setAccent = useAppState((s) => s.setAccent);
  const brightness = useAppState((s) => s.scheme);
  const setScheme = useAppState((s) => s.setScheme);
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';

  return (
    <>
      <ScreenHeader title="테마 색" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack gap="xl" style={[styles.preview, { backgroundColor: c.fillSoft }]}>
          <Row gap="md">
            {[0, 1, 2].map((i) => (
              <View key={i} style={[styles.dot, { backgroundColor: c.brandFill }]}>
                <IconCheck size={14} color={c.onColor} />
              </View>
            ))}
            {[3, 4].map((i) => (
              <View key={i} style={[styles.dot, { backgroundColor: c.fill }]} />
            ))}
          </Row>
          <Row gap="md">
            <Chip label="카페·간식" selected trailing={<IconCheck size={14} color={c.brand} />} />
            <Chip label="식비" />
          </Row>
          <Button label="저장하기" />
        </Stack>

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="색" first />
          {ACCENTS.map((a) => (
            <ListRow
              key={a.id}
              leading={<View style={[styles.swatch, { backgroundColor: palettes[a.id][scheme].brandFill }]} />}
              title={a.id === 'violet' ? `${a.label} (기본)` : a.label}
              trailing={a.id === accent ? <IconCheck size={22} color={c.brand} /> : <View style={styles.empty} />}
              onPress={() => setAccent(a.id)}
            />
          ))}
        </Stack>

        <Band thin />
        <Stack gap="xl" style={styles.group}>
          <SectionHeader size="xsmall" title="밝기" first />
          <Segmented
            items={[
              { value: 'system', label: '기기 설정' },
              { value: 'light', label: '라이트' },
              { value: 'dark', label: '다크' },
            ]}
            value={brightness}
            onChange={setScheme}
          />
        </Stack>
        <Band thin />
        <Text variant="label2" color="inkMuted" style={styles.note}>
          버튼 · 선택 · 탭 색이 바뀌어요. 지출 · 수입 색과 카테고리 색은 그대로예요.
        </Text>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['7xl'] },
  preview: { borderRadius: radius.card, padding: space.xl, marginTop: space.md },
  group: { paddingTop: space['3xl'], paddingBottom: space.md },
  dot: { width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 28, height: 28, borderRadius: radius.pill },
  empty: { width: 22 },
  note: { paddingTop: space.xl },
});
