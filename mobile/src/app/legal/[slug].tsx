import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { findLegalDocument, type LegalBlock } from '@/features/legal';
import { screenPadding, space } from '@/shared/theme';
import { EmptyState, Note, Row, ScreenHeader, SectionHeader, Stack, Table, Text } from '@/shared/ui';

const TABLE_FIRST_WIDTH = 120;

function Block({ block }: { block: LegalBlock }) {
  if (block.type === 'p') return <Text variant="body2Reading">{block.text}</Text>;
  if (block.type === 'table') {
    return <Table head={block.head} rows={block.rows} firstWidth={TABLE_FIRST_WIDTH} />;
  }

  return (
    <Stack gap="sm">
      {block.items.map((item, i) => (
        <Row key={item} gap="md" style={styles.item}>
          <Text variant="body2Reading" color="inkMuted">
            {block.type === 'steps' ? `${i + 1}.` : '·'}
          </Text>
          <Text variant="body2Reading" style={styles.grow}>
            {item}
          </Text>
        </Row>
      ))}
    </Stack>
  );
}

export default function LegalScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const doc = findLegalDocument(slug);

  if (!doc) {
    return (
      <>
        <ScreenHeader title="약관 및 정책" />
        <EmptyState title="문서를 찾지 못했어요" body="전체 메뉴의 「약관 및 정책」에서 다시 열어 주세요." />
      </>
    );
  }

  return (
    <>
      <ScreenHeader title={doc.title} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack gap="md" style={styles.lead}>
          <Note>{`시행일: ${doc.effective}`}</Note>
          <Text variant="body2Reading">{doc.intro}</Text>
        </Stack>
        {doc.sections.map((section) => (
          <Stack key={section.heading}>
            <SectionHeader title={section.heading} />
            <Stack gap="xl">
              {section.blocks.map((block, i) => (
                <Block key={`${section.heading}-${i}`} block={block} />
              ))}
            </Stack>
          </Stack>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  lead: { paddingTop: space.md },
  item: { alignItems: 'flex-start' },
  grow: { flex: 1 },
});
