import { after, linesOf, show } from '../report/helpers';
import { asset, assetsOf, enterAmount, fillNew, newPhone, statusOf } from './helpers';

it('자산이 하나도 없으면 빈 화면과 추가 단추가 보이고, 마지막 것을 지워도 빈 화면으로 돌아간다', async () => {
  const phone = await newPhone();
  expect(await linesOf(phone, 'assets')).toContain('적어 둔 자산이 없어요');
  const { assetId } = await assetsOf(phone).create(asset());
  expect(await linesOf(phone, 'assets')).toContain('비상금');
  await assetsOf(phone).remove(assetId);
  const list = await linesOf(phone, 'assets');

  expect(list).toContain('적어 둔 자산이 없어요');
  expect(list).not.toContain('자산 합계');
});

it('이름이 비었거나 공백뿐이거나 금액이 없으면 저장을 눌러도 서버에 보내지 않는다', async () => {
  const phone = await newPhone();
  const nameless = await fillNew(phone, '   ', 1_000);
  await nameless.press('저장');
  nameless.close();
  const free = await show(phone, 'newAsset');
  await free.type('자산 이름', '통장');
  await free.press('저장');
  free.close();

  expect(phone.requests.filter((r) => r.method === 'POST' && r.path === '/api/v1/assets')).toEqual([]);
});

it('다 쓴 통장은 0원으로 고칠 수 있고, 목록에 0원으로 남으며 합계에 영향이 없다', async () => {
  const phone = await newPhone();
  const { assetId } = await assetsOf(phone).create(asset({ amount: 7 }));
  await assetsOf(phone).create(asset({ name: '현금', amount: 1_000 }));
  const screen = await show(phone, 'asset', { id: String(assetId) });
  await screen.press('금액 고치기');
  await screen.press('지우기');
  await screen.press('확인');
  expect(screen.lines).toContain('금액을 고쳤어요');
  screen.close();

  const list = await linesOf(phone, 'assets');
  expect(list.slice(list.indexOf('비상금')).find((t) => t.endsWith('원'))).toBe('0원');
  expect(after(list, '자산 합계')).toBe('1,000원');
});

it('키패드로 적을 수 있는 가장 큰 금액 여러 개를 더해도 합계가 1원도 틀리지 않는다', async () => {
  const phone = await newPhone();
  const most = 999_999_999_999;
  const screen = await fillNew(phone, '큰돈', most);
  await screen.press('저장');
  screen.close();
  for (let i = 0; i < 4; i += 1) await assetsOf(phone).create(asset({ name: `큰돈${i}`, amount: most }));
  await assetsOf(phone).create(asset({ name: '동전', amount: 6 }));

  expect((await assetsOf(phone).list()).total).toBe(most * 5 + 6);
  expect(after(await linesOf(phone, 'assets'), '자산 합계')).toBe('5,000,000,000,001원');
});

it('이미 적힌 금액을 고칠 때 첫 숫자는 이어 붙지 않고 새로 적힌다', async () => {
  const phone = await newPhone();
  const { assetId } = await assetsOf(phone).create(asset({ amount: 5_000 }));
  const screen = await show(phone, 'asset', { id: String(assetId) });
  await screen.press('금액 고치기');
  await enterAmount(screen, 70);
  screen.close();

  expect((await assetsOf(phone).get(assetId)).amount).toBe(70);
});

it('20자 이름 · 이모지 · 특수문자는 한 글자도 바뀌지 않고, 21자부터는 거절된다', async () => {
  const phone = await newPhone();
  const names = ['가'.repeat(20), '여행 🏝️ 통장', `"따옴표" & <b>'; --`];
  for (const name of names) await assetsOf(phone).create(asset({ name }));

  expect((await assetsOf(phone).list()).assets.map((a) => a.name)).toEqual(names);
  expect(await linesOf(phone, 'assets')).toEqual(expect.arrayContaining(names));
  expect(await statusOf(assetsOf(phone).create(asset({ name: '가'.repeat(21) })))).toBe(400);
});

it('이름과 금액이 똑같은 자산 두 개는 따로 남고, 하나를 지우면 하나만 사라진다', async () => {
  const phone = await newPhone();
  const first = await assetsOf(phone).create(asset());
  const second = await assetsOf(phone).create(asset());
  await assetsOf(phone).remove(first.assetId);

  expect((await assetsOf(phone).list()).assets.map((a) => a.assetId)).toEqual([second.assetId]);
});

it('윤년 2월 29일 · 지난해 마지막 날을 기준일로 적어도 날짜가 하루도 밀리지 않는다', async () => {
  const phone = await newPhone();
  for (const asOf of ['2024-02-29', '2025-12-31', '2026-01-01']) await assetsOf(phone).create(asset({ name: asOf, asOf }));
  await phone.open();

  const list = await linesOf(phone, 'assets');
  expect(list.filter((t) => t.endsWith('기준'))).toEqual(['2월 29일 (목) 기준', '12월 31일 (수) 기준', '1월 1일 (목) 기준']);
});

it('자산이 30개여도 목록에 적은 순서대로 모두 보이고 합계가 맞는다', async () => {
  const phone = await newPhone();
  const names = Array.from({ length: 30 }, (_, i) => `통장${i + 1}`);
  for (const [i, name] of names.entries()) await assetsOf(phone).create(asset({ name, amount: i + 1 }));
  const list = await linesOf(phone, 'assets');

  expect(list.filter((t) => t.startsWith('통장') && names.includes(t))).toEqual(names);
  expect(list).toContain('30개');
  expect(after(list, '자산 합계')).toBe('465원');
});

it('저장 응답을 기다리는 사이 저장을 또 눌러도 하나만 생긴다', async () => {
  const phone = await newPhone();
  const screen = await fillNew(phone, '적금', 10_000);
  const first = screen.press('저장');
  await new Promise((resolve) => setImmediate(resolve));
  await Promise.all([first, screen.press('저장')]);
  screen.close();

  expect((await assetsOf(phone).list()).assets).toHaveLength(1);
});

it('지워진 자산이나 엉뚱한 주소로 열면 앱이 멈추지 않고 안내가 보인다', async () => {
  const phone = await newPhone();
  const { assetId } = await assetsOf(phone).create(asset());
  await assetsOf(phone).remove(assetId);

  expect(await linesOf(phone, 'asset', { id: String(assetId) })).toContain('삭제한 자산이에요');
  expect((await linesOf(phone, 'asset', { id: '없는번호' })).length).toBeGreaterThan(1);
});
