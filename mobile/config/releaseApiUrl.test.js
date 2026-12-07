const { releaseApiUrlProblem, assertReleaseApiUrl } = require('./releaseApiUrl');

const prod = (url) => ({ EAS_BUILD_PROFILE: 'production', EXPO_PUBLIC_API_URL: url });

describe('출시 빌드의 서버 주소 검사', () => {
  it('개발 중에는 주소가 없어도 통과한다', () => {
    expect(releaseApiUrlProblem({})).toBeNull();
    expect(releaseApiUrlProblem({ EAS_BUILD_PROFILE: 'development' })).toBeNull();
    expect(releaseApiUrlProblem({ NODE_ENV: 'test' })).toBeNull();
  });

  it('출시 프로필인데 주소가 없으면 막는다', () => {
    expect(releaseApiUrlProblem({ EAS_BUILD_PROFILE: 'production' })).toMatch('비어');
    expect(releaseApiUrlProblem({ EAS_BUILD_PROFILE: 'preview' })).toMatch('비어');
    expect(releaseApiUrlProblem({ NODE_ENV: 'production' })).toMatch('비어');
  });

  it('서버 없는 웹 데모는 주소 없이 통과하지만 스토어 빌드에는 데모 표시가 통하지 않는다', () => {
    expect(releaseApiUrlProblem({ NODE_ENV: 'production', EXPO_PUBLIC_DEMO: '1' })).toBeNull();
    expect(
      releaseApiUrlProblem({ EAS_BUILD_PROFILE: 'production', EXPO_PUBLIC_DEMO: '1' }),
    ).toMatch('비어');
  });

  it('http 주소는 막는다', () => {
    expect(releaseApiUrlProblem(prod('http://api.example.com'))).toMatch('https');
  });

  it.each([
    'https://localhost:8080',
    'https://127.0.0.1',
    'https://10.0.2.2:8080',
    'https://192.168.0.5',
    'https://172.20.1.1',
    'https://mac.local',
  ])('이 컴퓨터나 사설망 주소는 막는다: %s', (url) => {
    expect(releaseApiUrlProblem(prod(url))).toMatch('사설망');
  });

  it('주소로 읽을 수 없으면 막는다', () => {
    expect(releaseApiUrlProblem(prod('api.example.com'))).toMatch('읽을 수 없');
  });

  it('공개 https 주소는 통과한다', () => {
    expect(releaseApiUrlProblem(prod('https://api.example.com'))).toBeNull();
    expect(releaseApiUrlProblem(prod('https://172.32.0.1'))).toBeNull();
    expect(() => assertReleaseApiUrl(prod('https://api.example.com'))).not.toThrow();
  });

  it('문제가 있으면 빌드를 멈추는 오류를 던진다', () => {
    expect(() => assertReleaseApiUrl({ EAS_BUILD_PROFILE: 'production' })).toThrow('출시 빌드 중단');
  });
});
