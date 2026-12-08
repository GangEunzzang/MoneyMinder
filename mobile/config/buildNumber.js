function parseBuildNumber(raw) {
  if (raw === undefined || raw === '') return null;
  if (!/^[1-9]\d*$/.test(raw)) {
    throw new Error(`[출시 빌드 중단] APP_BUILD_NUMBER 는 1 이상의 정수여야 해요: ${raw}`);
  }
  return Number(raw);
}

function withBuildNumber(config, env = process.env) {
  const buildNumber = parseBuildNumber(env.APP_BUILD_NUMBER);
  if (buildNumber === null) return config;

  return {
    ...config,
    android: { ...config.android, versionCode: buildNumber },
    ios: { ...config.ios, buildNumber: String(buildNumber) },
  };
}

module.exports = { parseBuildNumber, withBuildNumber };
