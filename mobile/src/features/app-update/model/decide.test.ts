import {
  CHECK_INTERVAL_MS,
  decide,
  DEFAULT_FORCE_MESSAGE,
  DEFAULT_RECOMMEND_MESSAGE,
  parseCheck,
  shouldCheck,
  syncAllowed,
  type UpdateCheck,
} from './decide';

const STORE = 'https://apps.apple.com/app/id000';

function check(patch: Partial<UpdateCheck> = {}): UpdateCheck {
  return {
    status: 'RECOMMEND',
    latestVersion: '1.5.0',
    storeUrl: STORE,
    message: null,
    ...patch,
  };
}

describe('parseCheck', () => {
  it('서버 응답을 그대로 읽는다', () => {
    expect(
      parseCheck({
        status: 'FORCE',
        latestVersion: '1.5.0',
        minSupportedVersion: '1.2.0',
        storeUrl: STORE,
        message: '업데이트가 필요해요',
      }),
    ).toEqual({
      status: 'FORCE',
      latestVersion: '1.5.0',
      storeUrl: STORE,
      message: '업데이트가 필요해요',
    });
  });

  it('빈 값은 없는 것으로 읽는다', () => {
    expect(
      parseCheck({
        status: 'OK',
        latestVersion: null,
        storeUrl: ' ',
        message: '',
      }),
    ).toEqual({
      status: 'OK',
      latestVersion: null,
      storeUrl: null,
      message: null,
    });
  });

  it.each([
    null,
    undefined,
    'FORCE',
    3,
    [],
    {},
    { status: 'BLOCK' },
    { status: 1 },
    { status: 'force' },
  ])('모양이 다른 응답 %p 은 버린다', (raw) => {
    expect(parseCheck(raw)).toBeNull();
  });

  it.each([
    'https://apps.apple.com/app/id1',
    'itms-apps://apps.apple.com/app/id1',
    'market://details?id=a',
  ])('스토어 주소 %s 는 받는다', (url) => {
    expect(parseCheck({ status: 'FORCE', storeUrl: url })?.storeUrl).toBe(url);
  });

  it.each([
    'javascript:alert(1)',
    'moneyminder://data',
    'http://example.com',
    'apps.apple.com',
    42,
  ])('스토어 주소가 아닌 %p 는 버린다', (url) => {
    expect(parseCheck({ status: 'FORCE', storeUrl: url })?.storeUrl).toBeNull();
  });
});

describe('decide', () => {
  it('응답이 없거나 OK 면 아무것도 띄우지 않는다', () => {
    expect(decide(null, null)).toEqual({ kind: 'none' });
    expect(decide(check({ status: 'OK' }), null)).toEqual({ kind: 'none' });
  });

  it('강제는 닫은 적이 있어도 띄운다', () => {
    expect(decide(check({ status: 'FORCE', message: '보안 업데이트' }), '1.5.0')).toEqual({
      kind: 'force',
      storeUrl: STORE,
      message: '보안 업데이트',
    });
  });

  it('강제는 문구와 스토어 주소가 없어도 띄운다', () => {
    expect(decide(check({ status: 'FORCE', storeUrl: null, latestVersion: null }), null)).toEqual({
      kind: 'force',
      storeUrl: null,
      message: DEFAULT_FORCE_MESSAGE,
    });
  });

  it('권고는 그 버전을 닫은 적이 없을 때만 띄운다', () => {
    expect(decide(check(), null)).toEqual({
      kind: 'recommend',
      latestVersion: '1.5.0',
      storeUrl: STORE,
      message: DEFAULT_RECOMMEND_MESSAGE,
    });
    expect(decide(check(), '1.4.0').kind).toBe('recommend');
    expect(decide(check(), '1.5.0')).toEqual({ kind: 'none' });
  });

  it('더 새 버전이 나오면 닫았던 사람에게도 다시 띄운다', () => {
    expect(decide(check({ latestVersion: '1.6.0' }), '1.5.0').kind).toBe('recommend');
  });

  it('스토어 주소나 버전이 없는 권고는 띄우지 않는다', () => {
    expect(decide(check({ storeUrl: null }), null)).toEqual({ kind: 'none' });
    expect(decide(check({ latestVersion: null }), null)).toEqual({
      kind: 'none',
    });
  });
});

describe('shouldCheck', () => {
  const now = 1_800_000_000_000;

  it('켠 뒤 처음이면 묻는다', () => {
    expect(shouldCheck(null, now, null)).toBe(true);
  });

  it('방금 물었으면 다시 묻지 않고, 정한 시간이 지나면 묻는다', () => {
    expect(shouldCheck(now - 1, now, check())).toBe(false);
    expect(shouldCheck(now - CHECK_INTERVAL_MS + 1, now, null)).toBe(false);
    expect(shouldCheck(now - CHECK_INTERVAL_MS, now, check({ status: 'OK' }))).toBe(true);
  });

  it('강제 화면에서는 돌아올 때마다 묻는다', () => {
    expect(shouldCheck(now - 1, now, check({ status: 'FORCE' }))).toBe(true);
  });
});

describe('syncAllowed', () => {
  it('강제 업데이트가 걸려 있으면 서버와 주고받지 않는다', () => {
    expect(syncAllowed(check({ status: 'FORCE' }), true)).toBe(false);
  });

  it('첫 확인이 끝나기 전에는 기다린다', () => {
    expect(syncAllowed(null, false)).toBe(false);
  });

  it('확인에 실패했으면 연다', () => {
    expect(syncAllowed(null, true)).toBe(true);
  });

  it('강제가 풀리면 다시 연다', () => {
    expect(syncAllowed(check({ status: 'OK' }), true)).toBe(true);
    expect(syncAllowed(check({ status: 'RECOMMEND' }), true)).toBe(true);
  });
});
