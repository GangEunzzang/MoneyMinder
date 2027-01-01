import { Person, Phone } from '../phone';
import { after, allPages, clearExamples, emptyBook, fill, linesOf, on, withScreens } from './helpers';

afterEach(() => jest.useRealTimers());

const MINE = [['2026-01-05', 11_000, '앞사람가게'], ['2026-02-05', 22_000, '앞사람가게'], ['2026-03-05', 33_000, '앞사람가게']] as const;

async function writtenBook(): Promise<Phone> {
  on('2026-03-10');
  const phone = await emptyBook();
  await fill(phone, MINE);

  return phone;
}

it('게스트가 소셜 계정을 연결해도 홈 · 리포트 · 월 결산의 숫자가 그대로다', async () => {
  const phone = await writtenBook();
  const before = await allPages(phone);
  expect(before.report).toContain('3월에 33,000원 썼어요');
  await phone.login(new Person());
  await phone.open();

  expect(await allPages(phone)).toEqual(before);
});

it('이미 기록이 있는 계정으로 들어가면 폰에 있던 금액은 합계에 섞이지 않는다', async () => {
  const person = new Person();
  const old = await writtenBook();
  await old.login(person);
  const phone = await emptyBook();
  await fill(phone, [['2026-03-05', 700_000, '폰가게']]);
  await phone.login(person);

  expect(await linesOf(phone, 'report')).toContain('3월에 33,000원 썼어요');
});

it('로그아웃하면 앞사람 금액이 어느 화면에도 없고, 다음 사람은 자기 것만, 돌아온 사람은 그대로 본다', async () => {
  const phone = await writtenBook();
  const mine = new Person();
  await phone.login(mine);
  const before = await allPages(phone);
  const leaked = async () => /앞사람|[123]{2},000원/.test(JSON.stringify(await allPages(phone)));
  expect(await leaked()).toBe(true);

  expect(await phone.logout()).toBe(0);
  expect(await leaked()).toBe(false);
  await phone.login(new Person());
  await clearExamples(phone);
  await fill(phone, [['2026-03-07', 7_000, '뒷사람']]);
  expect(await leaked()).toBe(false);
  expect(await linesOf(phone, 'report')).toContain('3월에 7,000원 썼어요');

  expect(await phone.logout()).toBe(0);
  await phone.login(mine);
  expect((await linesOf(phone, 'report')).slice(0, 12)).toEqual(before.report.slice(0, 12));
  expect(await linesOf(phone, 'monthly')).toEqual(before.monthly);
});

it('회원 탈퇴하면 홈 · 리포트 · 월 결산에서 내가 적은 금액이 모두 사라진다', async () => {
  const phone = await writtenBook();
  await phone.login(new Person());
  await phone.withdraw();

  expect(after(await linesOf(phone, 'home'), '쓴 돈')).toBe('0원');
  expect(await linesOf(phone, 'report')).toContain('3월에는 기록이 없어요');
  expect(JSON.stringify(await allPages(phone))).not.toMatch(/앞사람|[123]{2},000원/);
});

it('앱을 지웠다 깔아도 지난 달들의 막대와 결산이 그대로 돌아온다', async () => {
  const phone = await writtenBook();
  const before = await allPages(phone);
  phone.reinstall();
  await phone.open();

  expect(await linesOf(phone, 'monthly')).toEqual(before.monthly);
  expect((await linesOf(phone, 'report')).slice(0, 12)).toEqual(before.report.slice(0, 12));
});

it('예전 버전이 남긴 읽을 수 없는 기록이 섞여 있어도 나머지로 리포트를 그린다', async () => {
  on('2026-03-10');
  const phone = withScreens(new Phone());
  const row = { id: 'old-1', type: 'expense', amount: 4_000, categoryId: 'food', paymentMethodId: null, date: '2026-03-02' };
  phone.disk.set('moneyminder.ledger.v2', JSON.stringify({
    version: 1,
    state: { transactions: [row, { ...row, id: 'old-2', amount: null }, { ...row, id: 'old-3', date: '어제' }], budget: 1_000_000 },
  }));
  await phone.open();

  expect(await linesOf(phone, 'report')).toContain('3월에 4,000원 썼어요');
});
