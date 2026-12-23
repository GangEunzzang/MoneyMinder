import { isSeedRecurring, useRecurring } from './store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

describe('고정 지출 첫 상태', () => {
  it('새로 설치하면 고정 지출이 없다', () => {
    expect(useRecurring.getInitialState().items).toEqual([]);
  });

  it('예전 버전이 넣어 둔 예시는 사용자가 만든 것과 구분한다', () => {
    expect(isSeedRecurring('netflix')).toBe(true);
    expect(isSeedRecurring('r-1')).toBe(false);
  });
});
