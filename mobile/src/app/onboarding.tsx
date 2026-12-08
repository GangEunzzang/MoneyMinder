import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type ColorName, radius, screenPadding, space, useColors } from '@/shared/theme';
import {
  ActionArea,
  Button,
  IconBadge,
  IconCheck,
  IconFlame,
  type IconProps,
  IconRepeat,
  Row,
  Stack,
  Text,
  TextButton,
} from '@/shared/ui';

type Slide = {
  title: string;
  body: string;
  Icon: (p: IconProps) => React.ReactElement;
  tint: ColorName;
  tintSoft: ColorName;
};

const SLIDES: Slide[] = [
  {
    title: '3초면 기록 끝',
    body: '지출 기록이 순식간에 끝나요\n결제처 · 카테고리를 자동으로 추천해요',
    Icon: IconCheck,
    tint: 'brand',
    tintSoft: 'brandSoft',
  },
  {
    title: '안 쓴 날도 미션이 돼요',
    body: '무지출 날마다 스트릭이 쌓여요\n배지도 모을 수 있어요',
    Icon: IconFlame,
    tint: 'caution',
    tintSoft: 'cautionSoft',
  },
  {
    title: '고정 지출은 알아서',
    body: '매월 나가는 돈은 결제일에 자동으로 기록돼요\n넷플릭스 · 통신비처럼요',
    Icon: IconRepeat,
    tint: 'positive',
    tintSoft: 'positiveSoft',
  },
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
      <Row style={styles.skipRow}>
        <TextButton
          label="건너뛰기"
          size="small"
          color="inkMuted"
          onPress={() => router.replace('/login')}
        />
      </Row>

      <Stack gap="6xl" center style={styles.body}>
        <IconBadge tone={slide.tintSoft} size={96} round="pill">
          <slide.Icon size={44} color={c[slide.tint]} />
        </IconBadge>
        <Stack gap="md" center>
          <Text variant="heading1" weight="bold" color="inkStrong" style={styles.copy}>
            {slide.title}
          </Text>
          <Text variant="body2Reading" color="inkSoft" style={styles.copy}>
            {slide.body}
          </Text>
        </Stack>
      </Stack>

      <Row gap="sm" center style={styles.dots}>
        {SLIDES.map((s, i) => (
          <View
            key={s.title}
            style={[
              styles.dot,
              i === index
                ? [styles.dotOn, { backgroundColor: c.brand }]
                : { backgroundColor: c.fillStrong },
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
  skipRow: {
    minHeight: 56,
    paddingHorizontal: screenPadding,
    justifyContent: 'flex-end',
  },
  body: { flex: 1, paddingHorizontal: screenPadding },
  copy: { textAlign: 'center' },
  dots: { paddingBottom: space['3xl'] },
  dot: { width: space.sm, height: space.sm, borderRadius: radius.pill },
  dotOn: { width: space['4xl'] },
});
