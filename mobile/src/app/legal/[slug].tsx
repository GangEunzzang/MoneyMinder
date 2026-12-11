import { router, useLocalSearchParams } from 'expo-router';
import { useRef } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { findLegalDocument, LEGAL_DOCUMENTS, type LegalBlock } from '@/features/legal';
import { screenPadding, space } from '@/shared/theme';
import {
  Accordion,
  Chip,
  Divider,
  EmptyState,
  Note,
  Row,
  ScreenHeader,
  SectionHeader,
  Stack,
  Table,
  Text,
  TextButton,
} from '@/shared/ui';

const TABLE_FIRST_WIDTH = 120;
const TABLE_MIN_WIDTH = 600;

function StackedRows({ rows }: { rows: string[][] }) {
  return (
    <Stack gap="xl">
      {rows.map(([title, ...rest], i) => (
        <Stack key={title} gap="xl">
          {i > 0 ? <Divider /> : null}
          <Stack gap="xs">
            <Text variant="body2Reading" weight="bold">
              {title}
            </Text>
            {rest.map((text) => (
              <Text key={text} variant="body2Reading">
                {text}
              </Text>
            ))}
          </Stack>
        </Stack>
      ))}
    </Stack>
  );
}

function Block({ block }: { block: LegalBlock }) {
  const { width } = useWindowDimensions();

  if (block.type === 'p') return <Text variant="body2Reading">{block.text}</Text>;
  if (block.type === 'table') {
    if (width < TABLE_MIN_WIDTH) return <StackedRows rows={block.rows} />;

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
  const scroller = useRef<ScrollView>(null);
  const offsets = useRef<Record<string, number>>({});

  if (!doc) {
    return (
      <>
        <ScreenHeader title="약관과 정책" />
        <EmptyState title="문서를 찾지 못했어요" body="설정의 「약관과 정책」에서 다시 열어 주세요." />
      </>
    );
  }

  return (
    <>
      <ScreenHeader title="약관과 정책" />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsBar}
        contentContainerStyle={styles.tabs}
      >
        {LEGAL_DOCUMENTS.map((d) => (
          <Chip
            key={d.slug}
            label={d.title}
            selected={d.slug === doc.slug}
            onPress={() => router.setParams({ slug: d.slug })}
          />
        ))}
      </ScrollView>
      <ScrollView ref={scroller} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack gap="md" style={styles.lead}>
          <Text variant="heading2" weight="bold" color="inkStrong">
            {doc.title}
          </Text>
          <Note>{`시행일: ${doc.effective}`}</Note>
          <Text variant="body2Reading">{doc.intro}</Text>
        </Stack>
        {doc.sections.length > 2 ? (
          <Accordion title="문서 목차">
            <Stack gap="xs">
              {doc.sections.map((section) => (
                <Row key={section.heading}>
                  <TextButton
                    label={section.heading}
                    size="small"
                    color="inkSoft"
                    onPress={() => scroller.current?.scrollTo({ y: offsets.current[section.heading] ?? 0 })}
                  />
                </Row>
              ))}
            </Stack>
          </Accordion>
        ) : null}
        {doc.sections.map((section) => (
          <View
            key={`${doc.slug}-${section.heading}`}
            onLayout={(e) => {
              offsets.current[section.heading] = e.nativeEvent.layout.y;
            }}
          >
            <SectionHeader title={section.heading} />
            <Stack gap="xl">
              {section.blocks.map((block, i) => (
                <Block key={`${section.heading}-${i}`} block={block} />
              ))}
            </Stack>
          </View>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  tabsBar: { flexGrow: 0, flexShrink: 0 },
  tabs: { paddingHorizontal: screenPadding, paddingVertical: space.md, gap: space.md },
  content: { paddingHorizontal: screenPadding, paddingBottom: space['6xl'] },
  lead: { paddingTop: space.md, paddingBottom: space.md },
  item: { alignItems: 'flex-start' },
  grow: { flex: 1 },
});
