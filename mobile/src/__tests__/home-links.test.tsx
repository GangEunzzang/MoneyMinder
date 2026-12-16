import { fireEvent, render, screen } from '@testing-library/react-native';

import { useLedger } from '@/entities/transaction/store';

import HomeScreen from '@/app/(tabs)/index';

const mockPush = jest.fn();

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-safe-area-context', () =>
  jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => ({
  router: { push: (to: unknown) => mockPush(to) },
  useFocusEffect: () => undefined,
}));

describe('홈 블록을 누르면 해당 메뉴로 간다', () => {
  beforeEach(() => {
    mockPush.mockClear();
    useLedger.setState({ budget: 1_000_000 });
  });

  it.each([
    [/^(무지출 \d+일째|오늘 무지출이면|내일 무지출이면)/, '/mission'],
    [/예산 보기$/, '/budget'],
    [/^쓴 돈 /, '/history'],
    [/^남은 예산 /, '/budget'],
    [/^오늘 남은 돈 /, '/budget'],
  ])('%s → %s', async (label, to) => {
    await render(<HomeScreen />);

    await fireEvent.press(screen.getByLabelText(label));

    expect(mockPush).toHaveBeenCalledWith(to);
  });

  it('예산이 없으면 예산 블록 전체가 아니라 「예산 정하기」만 누를 수 있다', async () => {
    useLedger.setState({ budget: 0 });
    await render(<HomeScreen />);

    expect(screen.queryByLabelText(/예산 보기$/)).toBeNull();

    await fireEvent.press(screen.getByText('예산 정하기'));

    expect(mockPush).toHaveBeenCalledWith('/budget');
  });
});
