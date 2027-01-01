// 시나리오를 기능지도(threadline/map.json)에 도메인마다 한 영역으로 넣는다: node scenarios/update-map.mjs <jest --json 결과 파일>
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { knownIssues } = createRequire(import.meta.url)('./known-issues.js');

const PREFIX = '가상 시나리오';
const DOMAINS = {
  account: '계정 · 로그인',
  ledger: '기록 · 내역',
  budget: '예산',
  category: '카테고리',
  'payment-method': '결제수단',
  recurring: '고정지출',
  capture: '결제 자동기록',
  sharing: '공유',
  asset: '자산',
  report: '홈 · 리포트',
  mission: '미션',
  invest: '투자',
  platform: '알림 · 설정 · 업데이트',
};
const VIEWS = {
  normal: '기본 흐름',
  edge: '값 · 날짜 경계',
  account: '계정 전환 · 남은 데이터',
  offline: '끊김 · 거절',
  devices: '여러 기기 · 동시',
  permission: '권한 · 잘못된 요청',
};

const here = path.dirname(fileURLToPath(import.meta.url));
const mapFile = path.join(here, '../../threadline/map.json');
const map = JSON.parse(fs.readFileSync(mapFile, 'utf8'));
const { testResults } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));

const files = new Map(testResults.map((file) => [path.relative(here, file.name).replace('.scenario.ts', ''), file]));

const screen = (domain, view) => {
  const id = `${domain}/${view}`;
  const file = files.get(id);
  if (!file) return [];
  files.delete(id);
  const known = knownIssues(file.name);

  return [
    {
      id: `scenario-${domain}-${view}`,
      name: `${DOMAINS[domain]} — ${VIEWS[view]}`,
      route: `/scenarios/${id}`,
      files: [`mobile/scenarios/${id}.scenario.ts`],
      journeys: file.assertionResults.map(({ title }) => ({
        name: title,
        steps: ['화면 없이 앱의 저장 · 동기화 · 로그인 코드를 로컬 서버에 붙여 돌린다.'],
        pass_when: title,
        watch_out: known.has(title) ? '알려진 문제. 고치기 전까지는 틀린 동작이 나오는 것을 확인한다.' : '',
        command: `cd mobile && scenarios/run.sh scenarios/${id}.scenario`,
      })),
    },
  ];
};

const areas = Object.keys(DOMAINS).map((domain) => ({
  name: `${PREFIX} · ${DOMAINS[domain]}`,
  screens: Object.keys(VIEWS).flatMap((view) => screen(domain, view)),
}));

if (files.size) throw new Error(`지도에 자리가 없는 파일: ${[...files.keys()].join(', ')}`);

map.areas = [...map.areas.filter((area) => !area.name.startsWith(PREFIX)), ...areas.filter((area) => area.screens.length)];
fs.writeFileSync(mapFile, `${JSON.stringify(map, null, 2)}\n`);
for (const area of areas) console.log(area.name, area.screens.map((s) => `${s.name.split(' — ')[1]} ${s.journeys.length}`).join(' · '));
