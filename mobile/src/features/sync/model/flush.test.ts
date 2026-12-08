import { type FlushDeps, flushLocalRecords } from './flush';

jest.mock('@/entities/transaction/store', () => ({}));
jest.mock('@/features/sync/model/captured', () => ({}));
jest.mock('@/features/sync/model/upload', () => ({}));

function deps(
  state: { unsaved: number; pending: boolean },
  upload: () => Promise<void>,
): FlushDeps & { uploads: number } {
  const box = { uploads: 0 };

  return Object.assign(box, {
    unsavedCount: () => state.unsaved,
    pending: async () => state.pending,
    upload: async () => {
      box.uploads += 1;
      await upload();
    },
  });
}

describe('flushLocalRecords', () => {
  it('올릴 것이 없으면 올리지 않고 0 이다', async () => {
    const d = deps({ unsaved: 0, pending: false }, async () => undefined);

    expect(await flushLocalRecords(d)).toBe(0);
    expect(d.uploads).toBe(0);
  });

  it('남은 기록을 다 올리면 0 이다', async () => {
    const state = { unsaved: 3, pending: false };
    const d = deps(state, async () => void (state.unsaved = 0));

    expect(await flushLocalRecords(d)).toBe(0);
    expect(d.uploads).toBe(1);
  });

  it('서버에 닿지 못하면 남은 건수를 돌려준다', async () => {
    const d = deps({ unsaved: 3, pending: false }, async () => {
      throw new Error('Network request failed');
    });

    expect(await flushLocalRecords(d)).toBe(3);
  });

  it('행은 다 올렸어도 올리다 만 흔적이 남았으면 끝난 것이 아니다', async () => {
    const d = deps({ unsaved: 0, pending: true }, async () => undefined);

    expect(await flushLocalRecords(d)).toBe(1);
  });
});
