import { Person } from '../phone';
import { clearExamples, linesOf } from '../report/helpers';
import { call, savedOn, signInTo } from '../server';
import { asset, assetsOf, assetsOn, fillNew, newPhone, PATH, statusOf } from './helpers';

it('게스트가 적은 자산은 소셜 계정을 연결해도, 앱을 지웠다 깔아도 이어진다', async () => {
  const phone = await newPhone();
  await assetsOf(phone).create(asset());
  phone.reinstall();
  await phone.open();
  expect(await linesOf(phone, 'assets')).toContain('비상금');

  const person = new Person();
  await phone.login(person);
  expect(await linesOf(phone, 'assets')).toContain('비상금');
  expect(await assetsOn(person.account!)).toEqual(['비상금 1000000']);
  expect(await linesOf(await newPhone(person), 'assets')).toContain('비상금');
});

it('이미 가입한 계정으로 들어가면 계정의 자산만 보이고 게스트 자산은 섞이지 않는다', async () => {
  const person = new Person();
  await assetsOf(await newPhone(person)).create(asset({ name: '계정통장' }));
  const phone = await newPhone();
  await assetsOf(phone).create(asset({ name: '폰통장' }));
  expect((await phone.login(person)).kind).toBe('conflict');

  expect((await assetsOf(phone).list()).assets.map((a) => a.name)).toEqual(['계정통장']);
  expect(await linesOf(phone, 'assets')).not.toContain('폰통장');
});

it('폰 기록을 고르면 게스트 자산이 그대로 남고 계정의 자산은 바뀌지 않는다', async () => {
  const person = new Person();
  await assetsOf(await newPhone(person)).create(asset({ name: '계정통장', amount: 1 }));
  const phone = await newPhone();
  await assetsOf(phone).create(asset({ name: '폰통장' }));
  await phone.login(person, 'kakao', 'phone');
  await phone.open();

  expect(await linesOf(phone, 'assets')).toContain('폰통장');
  expect(await assetsOn(person.account!)).toEqual(['계정통장 1']);
});

it.failing('기록 없이 자산만 적은 게스트도 이미 가입한 계정으로 들어갈 때 먼저 물어본다 (#331)', async () => {
  const person = await Person.joined();
  const phone = await newPhone();
  await clearExamples(phone);
  await assetsOf(phone).create(asset());

  expect((await phone.login(person)).kind).toBe('conflict');
});

it('로그아웃한 뒤 다른 사람이 로그인하면 연결이 끊겨 있어도 앞사람 자산이 화면에 보이지 않는다', async () => {
  const mine = new Person();
  const phone = await newPhone(mine);
  await assetsOf(phone).create(asset({ name: '앞사람통장' }));
  await linesOf(phone, 'assets');
  await phone.logout();
  await phone.login(new Person());
  phone.network = 'off';
  expect(JSON.stringify([await linesOf(phone, 'settings'), await linesOf(phone, 'assets')])).not.toMatch(/앞사람|1,000,000/);
  phone.network = 'on';
  expect(await linesOf(phone, 'assets')).toContain('적어 둔 자산이 없어요');

  await phone.logout();
  await phone.login(mine);
  expect(await linesOf(phone, 'assets')).toContain('앞사람통장');
});

it('로그아웃한 폰은 서버에서 자산을 더 읽거나 적지 못한다', async () => {
  const phone = await newPhone(new Person());
  const { assetId } = await assetsOf(phone).create(asset());
  await phone.logout();

  expect(await statusOf(assetsOf(phone).list())).toBe(401);
  expect(await statusOf(assetsOf(phone).remove(assetId))).toBe(401);
});

it('탈퇴하면 자산이 서버에서 사라지고, 같은 사람이 다시 가입해도 되살아나지 않는다', async () => {
  const person = new Person();
  const phone = await newPhone(person);
  const { assetId } = await assetsOf(phone).create(asset());
  const old = (await signInTo(person.account!))!.accessToken;
  await phone.withdraw();
  expect((await call('GET', `${PATH}/${assetId}`, undefined, old)).status).not.toBe(200);

  await phone.open();
  await phone.login(person);
  expect((await savedOn(person.account!)).records).toEqual([]);
  expect(await assetsOn(person.account!)).toEqual([]);
  expect(await linesOf(phone, 'assets')).toContain('적어 둔 자산이 없어요');
});

it.failing('껐다 켠 폰에서 탈퇴하면 전체 탭에 앞사람 자산 금액이 남지 않는다 (#331)', async () => {
  const phone = await newPhone(new Person());
  await assetsOf(phone).create(asset());
  await phone.open();
  expect(await linesOf(phone, 'settings')).toContain('1개 · 1,000,000원');
  await phone.withdraw();

  expect(await linesOf(phone, 'settings')).not.toContain('1개 · 1,000,000원');
});

it.failing('껐다 켠 폰에서 탈퇴한 뒤 「로그인 없이 시작하기」를 고르면 앱을 다시 켜지 않아도 자산을 추가할 수 있다 (#331)', async () => {
  const phone = await newPhone(new Person());
  await phone.open();
  await phone.withdraw();
  const screen = await fillNew(phone, '새통장', 1_000);
  await screen.press('저장');
  const { lines, went } = screen;
  screen.close();

  expect(lines).not.toContain('자산을 저장하지 못했어요');
  expect(went).toHaveLength(1);
});
