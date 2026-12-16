import { fireEvent, render, screen } from '@testing-library/react-native';
import { Animated, Text } from 'react-native';

import { BottomSheet } from './Sheet';

jest.mock('react-native-safe-area-context', () =>
  jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

describe('BottomSheet', () => {
  // 닫힘 애니메이션(200ms)이 검사 전에 끝나면 내용이 사라진다. 애니메이션이 끝나지 않게 막아 기계 속도와 상관없게 한다.
  // 시계를 통째로 멈추면 비동기 render 가 기다리다 시간 초과로 떨어진다(CI 에서 실제로 실패).
  beforeEach(() => {
    jest.spyOn(Animated, 'timing').mockReturnValue({
      start: () => undefined,
      stop: () => undefined,
      reset: () => undefined,
    });
  });
  afterEach(() => jest.restoreAllMocks());

  it('닫히는 동안에는 열려 있던 제목과 내용을 그대로 그린다', async () => {
    const { rerender } = await render(
      <BottomSheet visible title="식비 한 달 예산" onClose={jest.fn()}>
        <Text>450,000원</Text>
      </BottomSheet>,
    );

    // 부모는 닫으면서 고른 카테고리를 비운다. 미끄러져 내려가는 동안 제목이 「 한 달 예산」으로 바뀌면 안 된다.
    await rerender(
      <BottomSheet visible={false} title=" 한 달 예산" onClose={jest.fn()}>
        <Text>0원</Text>
      </BottomSheet>,
    );

    expect(screen.getByText('식비 한 달 예산')).toBeTruthy();
    expect(screen.getByText('450,000원')).toBeTruthy();
    expect(screen.queryByText('0원')).toBeNull();
  });

  it('시트 높이를 안 뒤에야 올리기 시작한다', async () => {
    await render(
      <BottomSheet visible title="예산" onClose={jest.fn()}>
        <Text>내용</Text>
      </BottomSheet>,
    );

    expect(Animated.timing).not.toHaveBeenCalled();

    await fireEvent(screen.getByText('내용'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 320 } },
    });

    expect(Animated.timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ toValue: 1 }));
  });

  it('한 번도 열지 않았으면 모달을 그리지 않는다', async () => {
    await render(
      <BottomSheet visible={false} title="예산" onClose={jest.fn()}>
        <Text>내용</Text>
      </BottomSheet>,
    );

    expect(screen.queryByText('내용')).toBeNull();
  });
});
