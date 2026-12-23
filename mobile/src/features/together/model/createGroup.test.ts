import { api, ApiError } from '@/shared/lib/api';

import { createGroup } from './createGroup';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-secure-store', () => ({}));
jest.mock('expo-crypto', () => ({
  getRandomBytes: (length: number) => Uint8Array.from({ length }, () => Math.floor(Math.random() * 252)),
}));
jest.mock('@/shared/lib/api', () => ({
  ...jest.requireActual('@/shared/lib/api'),
  api: { sharing: { create: jest.fn() } },
}));

const create = jest.mocked(api.sharing.create);
const group = { groupId: 1 } as Awaited<ReturnType<typeof api.sharing.create>>;
const keys = () => create.mock.calls.map(([, key]) => key);

beforeEach(() => create.mockReset());

describe('createGroup', () => {
  it('답을 못 받으면 한 번 더 보내고, 다시 눌러도 같은 이름은 같은 열쇠로 보낸다', async () => {
    create.mockRejectedValue(new Error('network'));
    await expect(createGroup('데이트')).rejects.toThrow('network');
    create.mockResolvedValue(group);
    await createGroup('데이트');

    expect(keys()).toHaveLength(3);
    expect(new Set(keys()).size).toBe(1);
  });

  it('만들어졌거나 이름이 바뀌면 새 열쇠를 쓴다', async () => {
    create.mockResolvedValue(group);
    await createGroup('우리 집');
    await createGroup('우리 집');
    await createGroup('제주 여행');

    expect(new Set(keys()).size).toBe(3);
  });

  it('서버가 거절한 것은 다시 보내지 않는다', async () => {
    create.mockRejectedValue(new ApiError(400, 'x'));

    await expect(createGroup('우리 집')).rejects.toThrow();
    expect(create).toHaveBeenCalledTimes(1);
  });
});
