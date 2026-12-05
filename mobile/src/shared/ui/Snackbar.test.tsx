import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { Snackbar } from './Snackbar';

describe('Snackbar', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('보이지 않을 때는 아무것도 그리지 않는다', async () => {
    await render(<Snackbar visible={false} heading="예산을 초과했어요" onDismiss={jest.fn()} />);

    expect(screen.queryByText('예산을 초과했어요')).toBeNull();
  });

  it('버튼을 누르면 onAction 을 부른다', async () => {
    const onAction = jest.fn();
    await render(
      <Snackbar
        visible
        heading="예산을 초과했어요"
        actionLabel="무지출 도전"
        onAction={onAction}
        onDismiss={jest.fn()}
      />,
    );

    await fireEvent.press(screen.getByText('무지출 도전'));

    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('4초 뒤 스스로 닫힌다', async () => {
    const onDismiss = jest.fn();
    await render(<Snackbar visible heading="배지 획득" onDismiss={onDismiss} />);

    await act(async () => {
      jest.advanceTimersByTime(4000);
    });

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
