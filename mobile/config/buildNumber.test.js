const { parseBuildNumber, withBuildNumber } = require('./buildNumber');

const base = { android: { package: 'p', versionCode: 1 }, ios: { buildNumber: '1', icon: 'i' } };

describe('빌드 번호 덮어쓰기', () => {
  it('APP_BUILD_NUMBER 가 없으면 app.json 값을 그대로 쓴다', () => {
    expect(withBuildNumber(base, {})).toBe(base);
    expect(withBuildNumber(base, { APP_BUILD_NUMBER: '' })).toBe(base);
  });

  it('있으면 안드로이드 versionCode 와 iOS buildNumber 를 같이 바꾼다', () => {
    const next = withBuildNumber(base, { APP_BUILD_NUMBER: '42' });
    expect(next.android).toEqual({ package: 'p', versionCode: 42 });
    expect(next.ios).toEqual({ buildNumber: '42', icon: 'i' });
  });

  it.each(['0', '-1', '1.5', 'abc', '07'])('%s 는 빌드를 멈춘다', (raw) => {
    expect(() => parseBuildNumber(raw)).toThrow('APP_BUILD_NUMBER');
  });
});
