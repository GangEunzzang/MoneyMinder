import { api, ApiError, REQUEST_TIMEOUT_MS } from './api';

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
  jest.useRealTimers();
});

describe('request', () => {
  it('응답이 없으면 정해 둔 시간 뒤에 끊는다', async () => {
    jest.useFakeTimers();
    globalThis.fetch = jest.fn(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    ) as typeof fetch;

    const pending = api.categories.list();
    const failed = expect(pending).rejects.toThrow('서버 응답이 늦어요');

    await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
    await failed;
  });

  it('제때 온 오류 응답은 상태 코드와 함께 던진다', async () => {
    globalThis.fetch = jest.fn(async () => ({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      text: async () => JSON.stringify({ code: 404, message: '없어요', data: null }),
    })) as unknown as typeof fetch;

    await expect(api.categories.list()).rejects.toEqual(new ApiError(404, '없어요'));
  });
});
