import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { findCategory, SEED_CATEGORIES } from '@/entities/category/model';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { notificationCapture } from '@/features/capture';
import { WeekDots } from '@/features/mission';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import { ActionArea, Button, ContentBadge, ListRow, Row, Stack, Text, TextButton } from '@/shared/ui';

function ExampleCard({ children }: { children: ReactNode }) {
  const c = useColors();

  return <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.linePrimary }]}>{children}</View>;
}

function RecordExample() {
  const cafe = findCategory(SEED_CATEGORIES, 'cafe');

  return (
    <ExampleCard>
      <ListRow
        leading={<MerchantIcon merchant="컴포즈커피" category={cafe} />}
        title="컴포즈커피"
        subtitle="카페·간식 · 신한체크"
        value="-2,500원"
      />
      <Row>
        <ContentBadge label={notificationCapture.supported ? '결제 알림으로 자동 기록' : '결제 문자로 기록'} tone="brand" />
      </Row>
    </ExampleCard>
  );
}

function MissionExample() {
  return (
    <ExampleCard>
      <Row between style={styles.cardHead}>
        <Text variant="body2" weight="bold" color="inkStrong">
          무지출 3일째
        </Text>
        <Text variant="label2" color="inkMuted">
          주 3일 목표
        </Text>
      </Row>
      <WeekDots week={[true, true, true, false, false, false, false]} todayIndex={3} pending />
    </ExampleCard>
  );
}

function RecurringExample() {
  const telecom = findCategory(SEED_CATEGORIES, 'telecom');

  return (
    <ExampleCard>
      <ListRow
        leading={<MerchantIcon merchant="SKT 통신비" category={telecom} />}
        title="SKT 통신비"
        subtitle="매월 25일 · 3일 전 알림"
        value="55,000원"
      />
      <Row>
        <ContentBadge label="결제일에 자동 기록" tone="positive" />
      </Row>
    </ExampleCard>
  );
}

const SLIDES: { title: string; body: string; Example: () => ReactNode }[] = [
  {
    title: '3초면 기록 끝',
    body: notificationCapture.supported
      ? '금액 넣고 카테고리만 고르면 끝나요\n결제 알림이 오면 카테고리까지 알아서 적어 둬요'
      : '금액 넣고 카테고리만 고르면 끝나요\n결제 문자를 붙여 넣으면 카테고리까지 알아서 적어 둬요',
    Example: RecordExample,
  },
  { title: '안 쓴 날도 미션이 돼요', body: '하루 지출 0원이면 무지출로 쌓여요\n주 목표를 채우면 배지를 받아요', Example: MissionExample },
  { title: '고정 지출은 알아서', body: '매달 나가는 돈은 결제일에 자동으로 적혀요\n결제 3일 전에 미리 알려 줘요', Example: RecurringExample },
];

export default function Onboarding() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);

  const slide = SLIDES[index];
  const last = index === SLIDES.length - 1;

  const next = () => (last ? router.replace('/login') : setIndex(index + 1));

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Row between style={styles.skipRow}>
        <Text variant="label1" weight="bold" color="inkMuted">
          {`${index + 1} / ${SLIDES.length}`}
        </Text>
        <TextButton label="건너뛰기" size="small" color="inkMuted" onPress={() => router.replace('/login')} />
      </Row>

      <Stack gap="6xl" style={styles.body}>
        <Stack gap="md">
          <Text variant="heading1" weight="bold" color="inkStrong">
            {slide.title}
          </Text>
          <Text variant="body2Reading" color="inkSoft">
            {slide.body}
          </Text>
        </Stack>
        <slide.Example />
      </Stack>

      <Row gap="sm" center style={styles.dots}>
        {SLIDES.map((s, i) => (
          <View
            key={s.title}
            style={[
              styles.dot,
              i === index ? [styles.dotOn, { backgroundColor: c.brand }] : { backgroundColor: c.fillStrong },
            ]}
          />
        ))}
      </Row>

      <ActionArea>
        <Button label={last ? '시작하기' : '다음'} onPress={next} />
      </ActionArea>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  skipRow: { minHeight: 56, paddingHorizontal: screenPadding },
  body: { flex: 1, paddingHorizontal: screenPadding, paddingTop: space['4xl'] },
  card: { borderWidth: 1, borderRadius: radius.card, paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.md },
  cardHead: { paddingTop: space.xl },
  dots: { paddingBottom: space['3xl'] },
  dot: { width: space.sm, height: space.sm, borderRadius: radius.pill },
  dotOn: { width: space['4xl'] },
});
