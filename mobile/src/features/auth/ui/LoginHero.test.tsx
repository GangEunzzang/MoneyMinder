import { fireEvent, render, screen } from '@testing-library/react-native';

import { LoginHero } from './LoginHero';

jest.mock('expo-router', () => ({ router: {} }));
jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => false }));

describe('LoginHero', () => {
  it('첫 장은 로고와 공유 안내만 보여주고 점을 누르면 예시 가계부로 전환한다', async () => {
    await render(<LoginHero inApp={false} />);

    expect(screen.getByText('머니마인더')).toBeTruthy();
    expect(screen.getByText('함께 쓴 돈만 골라서 공유해요')).toBeTruthy();
    expect(screen.queryByText('우리 집 가계부')).toBeNull();

    const pager = screen.getByLabelText('소개');
    expect(pager.props.accessibilityValue).toEqual({ text: '1/2' });
    await fireEvent.press(pager);

    expect(screen.queryByText('머니마인더')).toBeNull();
    expect(screen.getByText('우리 집 가계부')).toBeTruthy();
    expect(screen.getByText('예시')).toBeTruthy();
    expect(screen.getByText('서로 공유한 내역만 보여요')).toBeTruthy();
    expect(screen.getByText('민지 · 식비')).toBeTruthy();
    expect(screen.getByText('-32,400원')).toBeTruthy();
    expect(screen.getByText('나 · 생활')).toBeTruthy();
    expect(pager.props.accessibilityValue).toEqual({ text: '2/2' });

    await fireEvent.press(pager);
    expect(screen.getByText('머니마인더')).toBeTruthy();
  });

  it('화면 읽기에서 앞뒤로 넘기고 양 끝에서 멈춘다', async () => {
    await render(<LoginHero inApp={false} />);

    const pager = screen.getByLabelText('소개');
    for (const actionName of ['increment', 'increment', 'decrement', 'decrement']) {
      await fireEvent(pager, 'accessibilityAction', { nativeEvent: { actionName } });
      expect(pager.props.accessibilityValue.text).toBe(actionName === 'increment' ? '2/2' : '1/2');
    }
  });

  it('전체에서 들어오면 기기 변경 시 기록 복원을 안내한다', async () => {
    await render(<LoginHero inApp />);

    expect(screen.getByText('머니마인더')).toBeTruthy();
    expect(screen.getByText('로그인하면 새 폰에서도 기록을 불러올 수 있어요')).toBeTruthy();
    expect(screen.queryByText('함께 쓴 돈만 골라서 공유해요')).toBeNull();
  });
});
