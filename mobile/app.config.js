const { assertReleaseApiUrl } = require('./config/releaseApiUrl');

module.exports = ({ config }) => {
  assertReleaseApiUrl();
  return config;
};
