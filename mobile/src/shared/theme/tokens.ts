import { addHexOpacity, darkOriginTheme, lightOriginTheme } from '@montage-ui/theme';

type Origin = typeof lightOriginTheme | typeof darkOriginTheme;

function widen<T extends Record<string, string>>(o: T): { [K in keyof T]: string } {
  return o;
}

export type Accent = 'violet' | 'blue' | 'purple' | 'cyan' | 'ink';

export const DEFAULT_ACCENT: Accent = 'violet';

/** 고를 수 있는 테마 색. Montage 색 단계에서만 고르고, 흰 글씨를 얹는 면이 4.5:1 을 넘는 단계를 쓴다. */
export const ACCENTS: { id: Accent; label: string }[] = [
  { id: 'violet', label: '보라' },
  { id: 'blue', label: '파랑' },
  { id: 'purple', label: '자주' },
  { id: 'cyan', label: '청록' },
  { id: 'ink', label: '먹색' },
];

const ACCENT_STEP: Record<Accent, { pal: string; light: string; dark: string }> = {
  violet: { pal: 'violet', light: '50', dark: '60' },
  blue: { pal: 'blue', light: '50', dark: '60' },
  purple: { pal: 'purple', light: '30', dark: '40' },
  cyan: { pal: 'cyan', light: '30', dark: '40' },
  ink: { pal: 'coolNeutral', light: '17', dark: '40' },
};

function accentOf(t: Origin, accent: Accent): string {
  const step = ACCENT_STEP[accent];
  const pal = (t.atomic as unknown as Record<string, Record<string, string>>)[step.pal];

  return pal[t === lightOriginTheme ? step.light : step.dark];
}

/** 카테고리 · 결제수단 · 공유 카드에서 고르는 색. Montage 색상 단계에서만 뽑는다. */
export const HUES = [
  'red',
  'redOrange',
  'orange',
  'lime',
  'green',
  'cyan',
  'lightBlue',
  'blue',
  'violet',
  'purple',
  'pink',
  'coolNeutral',
] as const;
export type Hue = (typeof HUES)[number];
type HueKey = `hue${Capitalize<Hue>}` | `hue${Capitalize<Hue>}Deep` | `hue${Capitalize<Hue>}Soft`;

export function hueName(hue: Hue, shade: '' | 'Deep' | 'Soft' = ''): HueKey {
  return `hue${hue[0].toUpperCase()}${hue.slice(1)}${shade}` as HueKey;
}

function hueColors(t: Origin): Record<HueKey, string> {
  const atomic = t.atomic as unknown as Record<string, Record<string, string>>;
  const light = t === lightOriginTheme;
  const out = {} as Record<HueKey, string>;

  for (const hue of HUES) {
    const pal = atomic[hue];
    const base = pal[light ? '50' : '60'];
    const deep = hue === 'coolNeutral' ? pal[light ? '22' : '40'] : pal[light ? '30' : '40'];
    out[hueName(hue)] = base;
    out[hueName(hue, 'Deep')] = deep;
    out[hueName(hue, 'Soft')] = addHexOpacity(base, t.opacity[8]);
  }

  return out;
}

function colors(t: Origin, accent: Accent) {
  const { foreground: fg, background: bg, surface: sf, line: ln } = t.semantic;
  const white = t.semantic.static.white;
  const montage = {
    bg: bg.neutral.primary,
    bgAlt: bg.neutral.secondary,
    // 다크에서 bgAlt 는 바탕보다 어둡다. 구획 띠는 두 테마 모두 바탕보다 옅은 회색이어야 한다.
    band: sf.neutral.tertiary,
    surface: sf.elevated.primary,
    fill: sf.neutral.secondary,
    fillSoft: sf.neutral.tertiary,
    fillStrong: sf.neutral.strong,
    line: ln.neutral.tertiary,
    lineStrong: ln.neutral.secondary,
    linePrimary: ln.neutral.primary,
    lineOpaque: ln.neutral.secondaryOpaque,
    ink: fg.neutral.primary,
    inkStrong: fg.neutral.strong,
    inkSoft: fg.neutral.secondary,
    inkMuted: fg.neutral.tertiary,
    inkFaint: fg.neutral.quaternary,
    inactive: fg.inactive.primary,
    disabledInk: fg.disable.primary,
    disabledFill: sf.disable.primary,
    brand: accentOf(t, accent),
    brandFill: accentOf(t, accent),
    brandSoft: addHexOpacity(accentOf(t, accent), t.opacity[accent === 'ink' ? 8 : 5]),
    brandLine: addHexOpacity(accentOf(t, accent), t.opacity[43]),
    brandFocus: addHexOpacity(accentOf(t, accent), t.opacity[12]),
    positive: fg.positive.primary,
    positiveSoft: sf.positive.primary,
    caution: fg.cautionary.primary,
    cautionSoft: sf.cautionary.primary,
    negative: fg.negative.primary,
    negativeStrong: fg.negative.strong,
    negativeSoft: sf.negative.primary,
    negativeFill: sf.negative.strong,
    negativeLine: ln.negative.primary,
    accentViolet: fg.accent.violet,
    accentVioletSoft: sf.accent.violet,
    inverse: sf.neutral.inverse,
    onInverse: fg.neutral.inverse,
    onColor: white,
    dimmer: t.semantic.effect.dimmer.primary,
    toast: t.atomic.coolNeutral[t === lightOriginTheme ? 22 : 30],
  };

  return widen({
    ...montage,
    ...hueColors(t),
    // 저장된 카테고리·결제수단이 아래 이름으로 색을 가리킨다. 이름을 없애면 기존 데이터가 깨진다.
    surface2: montage.fill,
    hair: montage.line,
    hairStrong: montage.lineStrong,
    smoke: montage.inkMuted,
    mist: montage.inactive,
    // 카테고리 · 결제수단 · 미션이 저장해 둔 색 이름이다. 테마 색을 바꿔도 이 색은 그대로 보라다.
    violet: accentOf(t, 'violet'),
    violetFill: accentOf(t, 'violet'),
    violetDeep: montage.accentViolet,
    violetSoft: addHexOpacity(accentOf(t, 'violet'), t.opacity[5]),
    mint: montage.positive,
    mintText: montage.positive,
    mintSoft: montage.positiveSoft,
    peach: montage.caution,
    peachSoft: montage.cautionSoft,
    red: montage.negative,
    redFill: montage.negativeStrong,
    redSoft: montage.negativeSoft,
    onInk: montage.onInverse,
    onColorSoft: addHexOpacity(white, t.opacity[16]),
    onColorHigh: addHexOpacity(white, t.opacity[88]),
    onColorMid: addHexOpacity(white, t.opacity[74]),
    onColorLow: addHexOpacity(white, t.opacity[61]),
    scrim: montage.dimmer,
    // 제공자 로그인 버튼 색은 각 제공자 가이드가 정한 값이다. 테마를 따르지 않는다.
    kakao: '#FEE500',
    kakaoInk: '#191919',
    kakaoSymbol: '#000000',
    naver: '#03C75A',
    // Apple 은 밝은 바탕에 검은 버튼, 어두운 바탕에 흰 버튼을 쓴다.
    apple: t === darkOriginTheme ? '#FFFFFF' : '#000000',
    appleInk: t === darkOriginTheme ? '#000000' : '#FFFFFF',
    google: '#4285F4',
    googleRed: '#EA4335',
    googleYellow: '#FBBC05',
    googleGreen: '#34A853',
    googleFill: '#FFFFFF',
    googleLine: '#747775',
    googleInk: '#1F1F1F',
  });
}

export type Palette = ReturnType<typeof colors>;

export const palettes = Object.fromEntries(
  ACCENTS.map(({ id }) => [id, { light: colors(lightOriginTheme, id), dark: colors(darkOriginTheme, id) }]),
) as Record<Accent, { light: Palette; dark: Palette }>;

/** 테마 색과 상관없는 자리(가게 로고 바탕 등)가 쓰는 기본 팔레트. */
export const palette = palettes[DEFAULT_ACCENT];
export type ColorName = keyof Palette;

const REM = 16;
const source = lightOriginTheme.typography;

export type MontageType =
  | 'display3'
  | 'title1'
  | 'title2'
  | 'title3'
  | 'heading1'
  | 'heading2'
  | 'headline1'
  | 'headline2'
  | 'body1'
  | 'body2'
  | 'body2Reading'
  | 'label1'
  | 'label1Reading'
  | 'label2'
  | 'caption1'
  | 'caption2';

export type Weight = 'regular' | 'medium' | 'bold';

function scale(name: MontageType) {
  const v = source[name];
  const fontSize = parseFloat(v.fontSize) * REM;

  return {
    fontSize,
    lineHeight: parseFloat(v.lineHeight) * REM,
    letterSpacing: Math.round(parseFloat(v.letterSpacing) * fontSize * 1000) / 1000,
    weight: v.weight,
  };
}

export const type: Record<MontageType, ReturnType<typeof scale>> = {
  display3: scale('display3'),
  title1: scale('title1'),
  title2: scale('title2'),
  title3: scale('title3'),
  heading1: scale('heading1'),
  heading2: scale('heading2'),
  headline1: scale('headline1'),
  headline2: scale('headline2'),
  body1: scale('body1'),
  body2: scale('body2'),
  body2Reading: scale('body2Reading'),
  label1: scale('label1'),
  label1Reading: scale('label1Reading'),
  label2: scale('label2'),
  caption1: scale('caption1'),
  caption2: scale('caption2'),
};

/** 이전 스케일 이름. 아직 옮기지 않은 화면이 Montage 스케일로 그려지게 잇는다. */
export const legacyType = {
  display: ['display3', 'bold'],
  title2Soft: ['title2', 'bold'],
  title2Flat: ['title2', 'bold'],
  title2Light: ['title2', 'bold'],
  keypad: ['title3', 'medium'],
  keypadSmall: ['heading2', 'medium'],
  title3Flat: ['heading2', 'bold'],
  title3Soft: ['heading2', 'bold'],
  headlineStrong: ['headline2', 'bold'],
  headlineFlat: ['headline2', 'bold'],
  headline: ['headline2', 'bold'],
  subhead: ['body2', 'bold'],
  subheadFlat: ['body2', 'bold'],
  subheadBold: ['body2', 'bold'],
  label: ['body2', 'bold'],
  subheadSoft: ['body2', 'medium'],
  bodyStrong: ['label1', 'bold'],
  bodyBold: ['label1', 'bold'],
  body: ['label1', 'medium'],
  bodyLead: ['label1Reading', 'medium'],
  bodySoft: ['label1', 'regular'],
  bodySoftLead: ['label1Reading', 'regular'],
  calloutStrong: ['label2', 'bold'],
  overline: ['label2', 'bold'],
  calloutBold: ['label2', 'bold'],
  callout: ['label2', 'medium'],
  calloutSoft: ['label2', 'regular'],
  calloutSoftLead: ['label2', 'regular'],
  captionStrong: ['caption1', 'bold'],
  caption: ['caption1', 'bold'],
  captionSoft: ['caption1', 'medium'],
  captionMuted: ['caption1', 'regular'],
  captionMutedLead: ['caption1', 'regular'],
  microBold: ['caption2', 'bold'],
  micro: ['caption2', 'medium'],
  microSoft: ['caption2', 'regular'],
  nano: ['caption2', 'bold'],
  nanoSoft: ['caption2', 'medium'],
  nanoMuted: ['caption2', 'medium'],
} as const satisfies Record<string, readonly [MontageType, Weight]>;

export type TypeName = MontageType | keyof typeof legacyType;

export function resolveType(variant: TypeName, weight?: Weight) {
  const [name, legacyWeight] =
    variant in legacyType
      ? legacyType[variant as keyof typeof legacyType]
      : ([variant as MontageType, 'regular'] as const);
  const v = type[name];

  return {
    fontSize: v.fontSize,
    lineHeight: v.lineHeight,
    letterSpacing: v.letterSpacing,
    fontWeight: v.weight[weight ?? legacyWeight],
  };
}

export const space = {
  xxs: 2,
  xs: 4,
  sm: 6,
  md: 8,
  lg: 10,
  xl: 12,
  '2xl': 14,
  '3xl': 16,
  '4xl': 20,
  '5xl': 24,
  '6xl': 32,
  '7xl': 40,
} as const;

export const radius = {
  xs: 4,
  sm: 8,
  md: 10,
  lg: 12,
  xl: 14,
  card: 16,
  '2xl': 20,
  '3xl': 20,
  '4xl': 24,
  '5xl': 28,
  '6xl': 32,
  pill: 9999,
} as const;

export const screenPadding = space['4xl'];

const elevation = lightOriginTheme.semantic.elevation.shadow.normal;

export const shadow = {
  card: { boxShadow: elevation.xsmall },
  pill: { boxShadow: elevation.xsmall },
  raised: { boxShadow: elevation.medium },
  toast: { boxShadow: elevation.large },
  dialog: { boxShadow: elevation.xlarge },
} as const;

const HUE_LABEL: Record<Hue, string> = {
  red: '빨강',
  redOrange: '다홍',
  orange: '주황',
  lime: '연두',
  green: '초록',
  cyan: '청록',
  lightBlue: '하늘',
  blue: '파랑',
  violet: '보라',
  purple: '자주',
  pink: '분홍',
  coolNeutral: '회색',
};

export const ALL_TINTS: ColorName[] = HUES.flatMap((h) => [hueName(h), hueName(h, 'Deep')]);
/** 흰 글씨를 얹는 면(공유 카드)은 진한 단계만 쓴다. */
export const DEEP_TINTS: ColorName[] = HUES.map((h) => hueName(h, 'Deep'));

export function colorLabel(color: ColorName, fallback = '색'): string {
  for (const h of HUES) {
    if (color === hueName(h)) return HUE_LABEL[h];
    if (color === hueName(h, 'Deep')) return `진한 ${HUE_LABEL[h]}`;
  }

  return fallback;
}

export function softOf(color: ColorName): ColorName {
  for (const h of HUES) {
    if (color === hueName(h) || color === hueName(h, 'Deep')) return hueName(h, 'Soft');
  }

  return 'fillSoft';
}

