import { setupEntry } from './entry';

const base = { status: 'connected', account: 'social', used: false, waitedLong: false } as const;

describe('셋업을 물을지 정한다', () => {
  it('쓰던 계정이면 건너뛰고, 빈 계정이면 묻는다', () => {
    expect(setupEntry({ ...base, used: true })).toBe('skip');
    expect(setupEntry(base)).toBe('ask');
  });

  it('맞추는 중이거나 로그인 직후면 앞 계정의 상태로 정하지 않고 기다린다', () => {
    expect(setupEntry({ ...base, status: 'connecting', used: true })).toBe('wait');
    expect(setupEntry({ ...base, account: 'unknown', used: true })).toBe('wait');
  });

  it('끊겼거나 오래 걸리면 기다리지 않고 묻는다', () => {
    expect(setupEntry({ ...base, status: 'offline' })).toBe('ask');
    expect(setupEntry({ ...base, status: 'connecting', waitedLong: true })).toBe('ask');
  });

  it('늦게라도 맞춰져 쓰던 계정으로 드러나면 건너뛴다', () => {
    expect(setupEntry({ ...base, used: true, waitedLong: true })).toBe('skip');
  });
});
