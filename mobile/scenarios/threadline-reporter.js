// Threadline 지도가 돌리면 THREADLINE_RUN_DIR 를 준다. 시나리오마다 통과 · 실패를 manifest.json 에 남긴다.
const fs = require('node:fs');
const path = require('node:path');

const { knownIssues } = require('./known-issues');

const STATUS = { passed: 'pass', failed: 'fail' };

module.exports = class ThreadlineReporter {
  onRunComplete(_, results) {
    const dir = process.env.THREADLINE_RUN_DIR;
    if (!dir) return;

    const steps = results.testResults.flatMap((file) => {
      const journey = file.testFilePath.split('/scenarios/').pop().replace('.scenario.ts', '');
      const known = knownIssues(file.testFilePath);

      if (file.testExecError) {
        return [{ journey, id: journey, name: '시나리오 파일 읽기', status: 'fail', detail: file.failureMessage ?? '', ms: null }];
      }

      // Threadline 은 journey 가 지도의 여정 이름과 똑같을 때만 결과를 붙인다.
      return file.testResults.map((test) => ({
        journey: test.title,
        id: test.title,
        name: test.title,
        status: STATUS[test.status] ?? 'skip',
        detail: test.failureMessages.join('\n').slice(0, 4000) || (known.has(test.title) ? '알려진 문제 — 아직 고치지 않음' : ''),
        ms: test.duration ?? null,
      }));
    });

    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'manifest.json');
    fs.writeFileSync(`${file}.tmp`, JSON.stringify({ version: 1, target: '가상 폰 · 로컬 서버', running: false, steps }, null, 2));
    fs.renameSync(`${file}.tmp`, file);
  }
};
