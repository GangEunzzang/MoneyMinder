import fs from 'node:fs';
import path from 'node:path';

const REPO = path.resolve(__dirname, '../../..');
const APP = 'mobile/src/app';

type Area = { name: string; screens: { id: string; files?: string[]; journeys?: { steps?: string[] }[] }[] };

function screensIn(dir: string): string[] {
  return fs.readdirSync(path.join(REPO, dir), { withFileTypes: true }).flatMap((entry) => {
    const file = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return screensIn(file);

    return /\.tsx$/.test(entry.name) && !/^(_layout|\+)|\.test\./.test(entry.name) ? [file] : [];
  });
}

const { areas } = JSON.parse(fs.readFileSync(path.join(REPO, 'threadline/map.json'), 'utf8')) as { areas: Area[] };
const mapped = new Set(
  areas.filter((area) => area.name !== '기능지도에 없는 화면').flatMap((area) => area.screens.flatMap((s) => s.files ?? [])),
);
const screens = screensIn(APP);

it('앱의 모든 화면이 기능지도에 있다', () => {
  expect(screens.length).toBeGreaterThan(0);
  expect(screens.filter((file) => !mapped.has(file))).toEqual([]);
});

it('기능지도가 가리키는 화면 파일이 실제로 있다', () => {
  const gone = [...mapped].filter((file) => file.startsWith(`${APP}/`) && !fs.existsSync(path.join(REPO, file)));

  expect(gone).toEqual([]);
});
