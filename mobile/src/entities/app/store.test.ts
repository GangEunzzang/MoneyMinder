import { shortNickname } from './store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

describe('shortNickname', () => {
  it('20자까지는 그대로, 넘으면 앞 20자다', () => {
    expect(shortNickname('가'.repeat(20))).toBe('가'.repeat(20));
    expect(shortNickname('가'.repeat(21))).toBe('가'.repeat(20));
  });

  it('잘리는 자리에 걸린 이모지는 통째로 뺀다', () => {
    expect(shortNickname(`${'가'.repeat(19)}😀`)).toBe('가'.repeat(19));
    expect(shortNickname(`${'가'.repeat(17)}👨‍👩‍👧`)).toBe(`${'가'.repeat(17)}👨`);
  });
});
