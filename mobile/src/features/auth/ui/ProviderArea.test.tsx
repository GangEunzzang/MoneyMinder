import { render, screen } from '@testing-library/react-native';

import { ProviderArea } from './ProviderArea';

jest.mock('expo-router', () => ({ router: {} }));

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}));

jest.mock('expo-symbols', () => {
  const { View } = jest.requireActual('react-native');

  return { SymbolView: (props: object) => <View testID="symbol" {...props} /> };
});

const SIZING = ['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'minWidth', 'width', 'height'] as const;

function flat(style: unknown): Record<string, unknown> {
  if (Array.isArray(style)) return Object.assign({}, ...style.map(flat));

  return style && typeof style === 'object' ? (style as Record<string, unknown>) : {};
}

function sizingOf(style: unknown): Record<string, unknown> {
  const all = flat(style);

  return Object.fromEntries(SIZING.map((key) => [key, all[key]]));
}

describe('ProviderArea', () => {
  it('세로 배치는 네 버튼이 같은 높이 · 폭 규칙을 쓰고 Apple 도 같은 글자 스타일로 그린다', async () => {
    await render(
      <ProviderArea layout="stacked" providers={['kakao', 'naver', 'google', 'apple']} busy={null} onPress={jest.fn()} />,
    );

    const kakao = screen.getByLabelText('카카오 로그인');
    const apple = screen.getByLabelText('Apple로 로그인');

    expect(sizingOf(apple.props.style)).toEqual(sizingOf(kakao.props.style));
    expect(screen.getByText('Apple로 로그인')).toBeTruthy();
  });

  it('Apple 로고는 직접 그리지 않고 시스템 심볼을 쓴다', async () => {
    await render(<ProviderArea layout="stacked" providers={['apple']} busy={null} onPress={jest.fn()} />);

    expect(screen.getByTestId('symbol').props.name).toBe('apple.logo');
  });

  it('격자 배치도 네 칸이 같은 너비 규칙을 쓴다', async () => {
    await render(<ProviderArea providers={['kakao', 'naver', 'google', 'apple']} busy={null} onPress={jest.fn()} />);

    const google = screen.getByLabelText('Google로 계속하기');
    const apple = screen.getByLabelText('Apple로 로그인');

    expect(sizingOf(apple.props.style)).toEqual(sizingOf(google.props.style));
    expect(sizingOf(google.props.style)).toMatchObject({ flexBasis: 0, minWidth: 0, height: 48 });
  });
});
