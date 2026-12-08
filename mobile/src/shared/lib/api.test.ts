import {
  api,
  ApiError,
  authorizationUrl,
  REQUEST_TIMEOUT_MS,
  setAccessToken,
  setSessionRefresher,
} from './api';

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
    const failed = expect(pending).rejects.toThrow('서버가 응답하지 않아요');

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

describe('만료된 액세스 토큰', () => {
  type Call = { url: string; auth: string | undefined };

  function serverThatAccepts(valid: string, calls: Call[]) {
    return jest.fn(async (url: string, init?: RequestInit) => {
      const auth = (init?.headers as Record<string, string>).Authorization;

      calls.push({ url, auth });

      return auth === `Bearer ${valid}`
        ? { ok: true, status: 200, statusText: 'OK', text: async () => JSON.stringify({ data: [] }) }
        : {
            ok: false,
            status: 401,
            statusText: 'Unauthorized',
            text: async () => JSON.stringify({ message: '만료' }),
          };
    }) as unknown as typeof fetch;
  }

  afterEach(() => {
    setAccessToken(null);
    setSessionRefresher(null);
  });

  it('401 이면 새 토큰을 받아 한 번 다시 보낸다', async () => {
    const calls: Call[] = [];
    globalThis.fetch = serverThatAccepts('fresh', calls);
    setAccessToken('stale');
    setSessionRefresher(async () => {
      setAccessToken('fresh');

      return 'fresh';
    });

    await expect(api.categories.list()).resolves.toEqual([]);
    expect(calls.map((c) => c.auth)).toEqual(['Bearer stale', 'Bearer fresh']);
  });

  it('새 토큰을 못 받으면 401 그대로 던지고 다시 보내지 않는다', async () => {
    const calls: Call[] = [];
    globalThis.fetch = serverThatAccepts('fresh', calls);
    setAccessToken('stale');
    setSessionRefresher(async () => null);

    await expect(api.categories.list()).rejects.toEqual(new ApiError(401, '만료'));
    expect(calls).toHaveLength(1);
  });

  it('새 토큰으로도 401 이면 거기서 멈춘다', async () => {
    const calls: Call[] = [];
    const refresher = jest.fn(async () => 'still-bad');
    globalThis.fetch = serverThatAccepts('fresh', calls);
    setAccessToken('stale');
    setSessionRefresher(refresher);

    await expect(api.categories.list()).rejects.toEqual(new ApiError(401, '만료'));
    expect(calls).toHaveLength(2);
    expect(refresher).toHaveBeenCalledTimes(1);
  });

  it('토큰을 직접 받는 호출은 세션을 갱신하지 않는다', async () => {
    const calls: Call[] = [];
    const refresher = jest.fn(async () => 'fresh');
    globalThis.fetch = serverThatAccepts('fresh', calls);
    setAccessToken('stale');
    setSessionRefresher(refresher);

    await expect(api.auth.linkTicket('device-token')).rejects.toEqual(new ApiError(401, '만료'));
    expect(calls.map((c) => c.auth)).toEqual(['Bearer device-token']);
    expect(refresher).not.toHaveBeenCalled();
  });

  it('코드 교환과 재발급에는 지금 세션의 토큰을 싣지 않는다', async () => {
    const calls: Call[] = [];
    globalThis.fetch = serverThatAccepts('none', calls);
    setAccessToken('stale');

    await api.auth.exchange('code', 'verifier').catch(() => undefined);
    await api.auth.reissue('refresh').catch(() => undefined);

    expect(calls.map((c) => c.auth)).toEqual([undefined, undefined]);
  });

  it('로그인 시작 주소에 복귀 주소와 검증값을 인코딩해 싣는다', () => {
    expect(
      authorizationUrl('kakao', { frontend_redirect_uri: 'moneyminder://oauth', code_challenge: 'a-b_c' }),
    ).toBe(
      'http://localhost:8080/oauth2/authorization/kakao?frontend_redirect_uri=moneyminder%3A%2F%2Foauth&code_challenge=a-b_c',
    );
  });
});
