import { fireEvent, render, screen } from '@testing-library/react-native';

import { AmountSheet } from './AmountSheet';

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);

describe('AmountSheet', () => {
  it('한도를 넘게 누르면 한도에서 멈춘다', async () => {
    const onConfirm = jest.fn();
    await render(<AmountSheet visible title="총급여" value={0} max={500} onClose={jest.fn()} onConfirm={onConfirm} />);

    for (const key of ['9', '9', '9']) await fireEvent.press(screen.getByLabelText(key));
    await fireEvent.press(screen.getByText('확인'));

    expect(onConfirm).toHaveBeenCalledWith(500);
  });
});
