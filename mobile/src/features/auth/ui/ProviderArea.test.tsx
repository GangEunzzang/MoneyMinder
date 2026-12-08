import { render, screen } from '@testing-library/react-native';

import { radius } from '@/shared/theme';

import { ProviderArea } from './ProviderArea';

jest.mock('expo-router', () => ({ router: {} }));

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}));

jest.mock('expo-apple-authentication', () => {
  const { View } = jest.requireActual('react-native');

  return {
    AppleAuthenticationButtonType: { SIGN_IN: 0 },
    AppleAuthenticationButtonStyle: { WHITE: 0, BLACK: 2 },
    AppleAuthenticationButton: (props: object) => <View testID="apple-system-button" {...props} />,
  };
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
  it('둘째 줄의 Google 칸과 Apple 칸은 첫 줄처럼 같은 너비 · 높이 규칙을 쓴다', async () => {
    await render(<ProviderArea providers={['kakao', 'naver', 'google', 'apple']} busy={null} onPress={jest.fn()} />);

    const kakao = screen.getByLabelText('카카오 로그인');
    const google = screen.getByLabelText('Google로 계속하기');
    const appleCell = screen.getByTestId('apple-system-button').parent;

    expect(sizingOf(google.props.style)).toEqual(sizingOf(kakao.props.style));
    expect(sizingOf(appleCell?.props.style)).toEqual(sizingOf(google.props.style));
    expect(sizingOf(google.props.style)).toMatchObject({ flexBasis: 0, minWidth: 0, height: 48 });
  });

  it('Apple 시스템 버튼은 칸을 꽉 채우고 다른 칸과 같은 모서리를 쓴다', async () => {
    await render(<ProviderArea providers={['kakao', 'naver', 'google', 'apple']} busy={null} onPress={jest.fn()} />);

    const button = screen.getByTestId('apple-system-button');

    expect(button.props.cornerRadius).toBe(radius.lg);
    expect(flat(button.props.style)).toMatchObject({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 });
  });
});
