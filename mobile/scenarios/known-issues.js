const fs = require('node:fs');

/** `it.failing` 으로 적은 시나리오 제목. */
exports.knownIssues = (file) =>
  new Set([...fs.readFileSync(file, 'utf8').matchAll(/\bit\.failing\(\s*(['"`])(.*?)\1/gs)].map((m) => m[2]));
