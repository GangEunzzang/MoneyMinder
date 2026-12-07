const RELEASE_PROFILES = new Set(['preview', 'production']);

function isReleaseBuild(env) {
  return RELEASE_PROFILES.has(env.EAS_BUILD_PROFILE) || env.NODE_ENV === 'production';
}

function isWebDemo(env) {
  return env.EXPO_PUBLIC_DEMO === '1' && !env.EAS_BUILD_PROFILE;
}

function releaseApiUrlProblem(env) {
  if (!isReleaseBuild(env) || isWebDemo(env)) return null;

  const raw = env.EXPO_PUBLIC_API_URL;
  if (!raw) return 'EXPO_PUBLIC_API_URL 이 비어 있어요.';

  let url;
  try {
    url = new URL(raw);
  } catch {
    return `EXPO_PUBLIC_API_URL 을 주소로 읽을 수 없어요: ${raw}`;
  }

  if (url.protocol !== 'https:') return `EXPO_PUBLIC_API_URL 은 https 여야 해요: ${raw}`;

  const host = url.hostname;
  const local =
    host === 'localhost' ||
    host === '[::1]' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    /^(127|10)\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host);
  if (local) return `EXPO_PUBLIC_API_URL 이 이 컴퓨터나 사설망을 가리켜요: ${raw}`;

  return null;
}

function assertReleaseApiUrl(env = process.env) {
  const problem = releaseApiUrlProblem(env);
  if (problem) {
    throw new Error(`[출시 빌드 중단] ${problem} 운영 서버 주소를 넣고 다시 빌드하세요.`);
  }
}

module.exports = { assertReleaseApiUrl, releaseApiUrlProblem };
