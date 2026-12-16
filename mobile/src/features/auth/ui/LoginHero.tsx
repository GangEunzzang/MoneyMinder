import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { findCategory, SEED_CATEGORIES } from '@/entities/category/model';
import { MerchantIcon } from '@/entities/transaction/MerchantIcon';
import { wonUnit } from '@/shared/lib/format';
import { radius, screenPadding, space, useColors } from '@/shared/theme';
import { ListRow, Row, Stack, Text } from '@/shared/ui';

const EXAMPLES = [
  { merchant: '배달의민족', author: '민지', categoryId: 'food', amount: 21500 },
  { merchant: '이마트', author: '나', categoryId: 'food', amount: 32400 },
  { merchant: '다이소', author: '나', categoryId: 'living', amount: 6000 },
];

function Intro({ inApp }: { inApp: boolean }) {
  const c = useColors();
  const size = space['7xl'];

  return (
    <Stack center gap="3xl">
      <Row gap="md" center>
        <Svg width={size * 0.8} height={size} viewBox="21 9 58 74" accessible={false}>
          <Path
            d="M51 12C54 25 74 34 74 56A24 24 0 0 1 26 56C26 46 30 39 36 32C37 38 40 42.5 44.5 44C42.5 32 45 21 51 12Z"
            fill={c.brand}
            stroke={c.brand}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <Circle cx={50} cy={59} r={12} fill={c.bg} />
          <Circle cx={50} cy={59} r={6} fill={c.brand} />
        </Svg>
        <Text variant="title1" weight="bold" color="inkStrong" maxFontSizeMultiplier={1.4}>
          머니마인더
        </Text>
      </Row>
      <Text variant="body1" color="inkSoft" style={styles.center}>
        {inApp ? '로그인하면 새 폰에서도 기록을 불러올 수 있어요' : '함께 쓴 돈만 골라서 공유해요'}
      </Text>
    </Stack>
  );
}

function SharedExample() {
  return (
    <Stack gap="md">
      <Row between>
        <Text variant="title3" weight="bold" color="inkStrong">
          우리 집 가계부
        </Text>
        <Text variant="label2" color="inkMuted">
          예시
        </Text>
      </Row>
      <Text variant="body2" color="inkSoft">
        서로 공유한 내역만 보여요
      </Text>
      <Stack>
        {EXAMPLES.map(({ merchant, author, categoryId, amount }) => {
          const category = findCategory(SEED_CATEGORIES, categoryId);

          return (
            <ListRow
              key={merchant}
              title={merchant}
              subtitle={`${author} · ${category.label}`}
              value={`-${wonUnit(amount)}`}
              leading={<MerchantIcon merchant={merchant} category={category} />}
            />
          );
        })}
      </Stack>
    </Stack>
  );
}

export function LoginHero({ inApp }: { inApp: boolean }) {
  const c = useColors();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const pager = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);

  const go = (target: number) => {
    pager.current?.scrollTo({ x: target * width, animated: !reduced });
    setPage(target);
  };

  return (
    <Stack gap={height < 720 ? 'md' : '3xl'}>
      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={({ nativeEvent }) => setPage(nativeEvent.contentOffset.x >= width / 2 ? 1 : 0)}
      >
        {[0, 1].map((i) => (
          <View
            key={i}
            style={[styles.page, { width }]}
            accessibilityElementsHidden={page !== i}
            importantForAccessibility={page !== i ? 'no-hide-descendants' : 'auto'}
          >
            {i === 0 ? <Intro inApp={inApp} /> : <SharedExample />}
          </View>
        ))}
      </ScrollView>
      <Pressable
        accessibilityRole="adjustable"
        accessibilityLabel="소개"
        accessibilityValue={{ text: `${page + 1}/2` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (nativeEvent.actionName === 'increment') go(1);
          if (nativeEvent.actionName === 'decrement') go(0);
        }}
        onPress={() => go(1 - page)}
        style={styles.pager}
      >
        <Row gap="sm" center>
          {[0, 1].map((i) => (
            <View
              key={i}
              style={[styles.dot, page === i && styles.active, { backgroundColor: page === i ? c.brand : c.fillStrong }]}
            />
          ))}
        </Row>
      </Pressable>
    </Stack>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  page: { paddingHorizontal: screenPadding, justifyContent: 'center' },
  pager: { minHeight: 44, minWidth: 88, alignSelf: 'center', justifyContent: 'center' },
  dot: { width: space.sm, height: space.sm, borderRadius: radius.pill },
  active: { width: space['3xl'] },
});
