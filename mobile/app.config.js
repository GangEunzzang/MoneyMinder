const { assertReleaseApiUrl } = require('./config/releaseApiUrl');

module.exports = ({ config }) => {
  assertReleaseApiUrl();
  if (!process.env.EXPO_BASE_URL) return config;

  return { ...config, experiments: { ...config.experiments, baseUrl: process.env.EXPO_BASE_URL } };
};
