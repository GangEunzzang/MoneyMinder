const { assertReleaseApiUrl } = require('./config/releaseApiUrl');
const { withBuildNumber } = require('./config/buildNumber');

module.exports = ({ config }) => {
  assertReleaseApiUrl();
  const versioned = withBuildNumber(config);
  if (!process.env.EXPO_BASE_URL) return versioned;

  return {
    ...versioned,
    experiments: { ...versioned.experiments, baseUrl: process.env.EXPO_BASE_URL },
  };
};
