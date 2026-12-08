import { captureCopy } from './copy';

describe('captureCopy', () => {
  it('알림을 읽는 빌드는 자동기록을 말한다', () => {
    expect(captureCopy(true)).toEqual({ title: '결제 알림 자동기록', tagline: '결제 알림을 자동으로 기록해요' });
  });

  it('알림을 못 읽는 빌드는 붙여넣기를 말하고 알림을 꺼내지 않는다', () => {
    const copy = captureCopy(false);

    expect(copy).toEqual({ title: '결제 문자 기록', tagline: '붙여넣기 한 번으로 기록해요' });
    expect(`${copy.title} ${copy.tagline}`).not.toContain('알림');
  });
});
