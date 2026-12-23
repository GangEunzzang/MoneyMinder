import { ApiError } from '@/shared/lib/api';

import {
  edited,
  flushUnsent,
  hasEdit,
  isRemoved,
  moment,
  reconcile,
  registerSender,
  removed,
  removedUnsaved,
  renamed,
  resetUnsent,
  type SendContext,
  stopWaitingForCreates,
  unsentCount,
} from './store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const send = jest.fn<Promise<{ partial?: boolean } | void>, [string, SendContext]>();
const remove = jest.fn<Promise<void>, [number]>();
const removeByKey = jest.fn<Promise<void>, [string]>();
const offline = new Error('network');
const row = (id: string, name = id) => ({ id, name });
const byName = (a: { name: string }, b: { name: string }) => a.name === b.name;

beforeEach(() => {
  resetUnsent();
  send.mockReset().mockResolvedValue(undefined);
  remove.mockReset().mockResolvedValue(undefined);
  removeByKey.mockReset().mockResolvedValue(undefined);
  registerSender('recurring', { send, remove });
  registerSender('method', { send, remove, removeByKey });
});

describe('보내기', () => {
  it('못 보낸 것은 남아 있다가 다음에 간다', async () => {
    send.mockRejectedValueOnce(offline);
    await edited('recurring', '1');
    expect(unsentCount()).toBe(1);

    await flushUnsent();
    expect(unsentCount()).toBe(0);
  });

  it('보내는 사이 고치면 끝난 뒤 새 값을 이어서 보낸다', async () => {
    let answer: () => void = () => undefined;
    send.mockReturnValueOnce(new Promise<void>((resolve) => (answer = resolve)));
    const first = edited('recurring', '1');
    void edited('recurring', '1');
    expect(send).toHaveBeenCalledTimes(1);

    answer();
    await first;
    expect(send).toHaveBeenCalledTimes(2);
    expect(hasEdit('recurring', '1')).toBe(false);
  });

  it('답을 잃은 만들기는 다시 보낼 때 이미 있는지 찾아보게 하고, 서버가 답한 거절은 그러지 않는다', async () => {
    send.mockRejectedValueOnce(offline);
    await edited('recurring', 'lost');
    await flushUnsent();
    expect(send.mock.calls.map(([, context]) => context.tried)).toEqual([false, true]);

    send.mockClear();
    send.mockRejectedValueOnce(new ApiError(401, '로그인'));
    await edited('recurring', 'no-token');
    await flushUnsent();
    expect(send.mock.calls.map(([, context]) => context.tried)).toEqual([false, false]);
  });

  it('답을 잃은 뒤 고쳤으면 만든 것을 받은 다음 고친 값을 이어서 보낸다', async () => {
    const changed: boolean[] = [];
    send.mockImplementation(async (_, context) => void changed.push(context.changed()));
    send.mockRejectedValueOnce(offline);
    await edited('method', 'local');
    await edited('method', 'local');

    expect(changed).toEqual([true, false]);
    expect(unsentCount()).toBe(0);
  });

  it('답이 늦는 만들기를 놓아주면 다시 보내고, 늦게 온 앞 답은 버린다', async () => {
    let late: () => void = () => undefined;
    let first: SendContext | undefined;
    send.mockImplementationOnce((_, context) => {
      first = context;

      return new Promise<void>((resolve) => (late = resolve));
    });
    const job = edited('method', 'local');
    await stopWaitingForCreates(0);
    await flushUnsent();
    expect(send).toHaveBeenCalledTimes(2);
    expect(unsentCount()).toBe(0);

    late();
    await job;
    expect(first?.stale()).toBe(true);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('서버 번호를 받으면 그 사이 고친 것이 새 번호로 간다', async () => {
    send.mockImplementationOnce(async () => {
      await Promise.resolve();
      void edited('recurring', 'local');
      renamed('recurring', 'local', '7');
    });
    await edited('recurring', 'local');

    expect(send.mock.calls.map(([id]) => id)).toEqual(['local', '7']);
    expect(unsentCount()).toBe(0);
  });

  it('기기를 비운 뒤 온 답은 아무것도 되돌리지 않는다', async () => {
    let fail: (error: Error) => void = () => undefined;
    send.mockReturnValueOnce(new Promise<void>((_, reject) => (fail = reject)));
    const job = edited('recurring', '1');
    resetUnsent();
    fail(offline);
    await job;

    expect(unsentCount()).toBe(0);
  });
});

describe('지우기', () => {
  it('닿지 못하면 남겨 두고, 서버가 안 된다고 하면 되살린다', async () => {
    remove.mockRejectedValueOnce(offline);
    await removed('recurring', 1);
    expect([unsentCount(), isRemoved('recurring', '1')]).toEqual([1, true]);

    remove.mockRejectedValueOnce(new ApiError(403, '남의 것'));
    await flushUnsent();
    expect([unsentCount(), isRemoved('recurring', '1')]).toEqual([0, false]);
  });
});

describe('번호를 받기 전에 지우기', () => {
  it('보낸 적이 없으면 서버를 부르지 않는다', async () => {
    removedUnsaved('method', 'local', 'k');
    await flushUnsent();

    expect(removeByKey).not.toHaveBeenCalled();
  });

  it('답을 잃었으면 키로 지우고, 닿지 못하면 남겨 두며 그 키의 서버 행을 감춘다', async () => {
    send.mockRejectedValueOnce(offline);
    await edited('method', 'local');
    removeByKey.mockRejectedValueOnce(offline);
    removedUnsaved('method', 'local', 'k');
    await new Promise((resolve) => setTimeout(resolve, 0));
    const { rows } = reconcile('method', [{ ...row('9'), clientKey: 'k' }], [], moment(), () => true, byName);
    expect(rows).toEqual([]);

    await flushUnsent();
    expect(removeByKey).toHaveBeenLastCalledWith('k');
    expect(unsentCount()).toBe(0);
  });
});

describe('서버 목록과 맞추기', () => {
  it('키가 있는 행은 내용이 같아도 키가 같을 때만 같은 것으로 본다', async () => {
    const mine = { ...row('local', '커피'), clientKey: 'a' };
    const { rows } = reconcile(
      'method',
      [{ ...row('8', '커피'), clientKey: 'a' }, { ...row('9', '커피'), clientKey: 'b' }],
      [mine], moment(), () => true, byName,
    );

    expect(rows.map((r) => r.id)).toEqual(['9']);
  });

  it('못 보낸 것 · 목록을 부른 뒤 고친 것은 기기 것을, 나머지는 서버 것을 쓴다', async () => {
    send.mockRejectedValueOnce(offline);
    await edited('recurring', '1');
    const since = moment();
    await edited('recurring', '2');

    const { rows } = reconcile(
      'recurring',
      [row('1', '서버'), row('2', '서버'), row('3', '서버')],
      [row('1', '기기'), row('2', '기기'), row('3', '기기')],
      since, () => true, byName,
    );
    expect(rows.map((r) => r.name)).toEqual(['기기', '기기', '서버']);
  });

  it('서버에서 사라진 행은 버리고, 못 올린 행은 남긴다', () => {
    const { rows, extra } = reconcile('recurring', [], [row('1'), row('local')], moment(), () => true, byName);

    expect([rows, extra.map((r) => r.id)]).toEqual([[], ['local']]);
  });

  it('답만 잃은 행은 서버 것을 감춰 두 벌로 보이지 않게 한다', async () => {
    send.mockRejectedValue(offline);
    await edited('recurring', 'local');

    const { rows, extra } = reconcile(
      'recurring', [row('9', '월세')], [row('local', '월세')], moment(), () => true, byName,
    );
    expect([...rows, ...extra].map((r) => r.id)).toEqual(['local']);
  });
});
