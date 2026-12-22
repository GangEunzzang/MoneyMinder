import { after, allPages, emptyBook, fill, linesOf, on, show, spend } from './helpers';

afterEach(() => jest.useRealTimers());

const RECORDS = '/api/v1/account-books';

it('연결이 끊긴 채 켜고 적어도 홈 · 리포트 · 월 결산이 바로 계산되고, 연결된 뒤에도 금액이 두 배가 되지 않는다', async () => {
  on('2026-03-10');
  const phone = await emptyBook();
  await fill(phone, [['2026-02-05', 20_000], ['2026-03-05', 10_000]]);
  phone.network = 'off';
  await phone.open();
  await fill(phone, [['2026-02-06', 5_000], ['2026-03-06', 3_000, '', 'cafe']]);

  const offline = await allPages(phone);
  expect(offline.report).toContain('3월에 13,000원 썼어요');
  expect(offline.monthly).toContain('25,000원');
  expect(after(offline.home, '쓴 돈')).toBe('13,000원');

  phone.network = 'on';
  await phone.open();
  await phone.open();
  const online = await allPages(phone);
  expect(online.report).toEqual(offline.report);
  expect(online.monthly).toEqual(offline.monthly);
  expect(after(online.home, '쓴 돈')).toBe('13,000원');
});

it('연결이 끊긴 사이 지운 기록은 다시 켜도 합계에 되돌아오지 않는다', async () => {
  on('2026-03-10');
  const phone = await emptyBook();
  await fill(phone, [['2026-03-05', 10_000, '지울것'], ['2026-03-06', 4_000]]);
  phone.network = 'off';
  phone.app.ledger.useLedger.getState().remove(phone.records.find((t) => t.merchant === '지울것')!.id);
  await phone.quiet();
  phone.network = 'on';
  await phone.open();

  expect(await linesOf(phone, 'report')).toContain('3월에 4,000원 썼어요');
});

it.failing('저장 응답을 잃은 기록이 이번 달 지출에 두 번 더해지지 않는다 (#313)', async () => {
  on('2026-03-10');
  const phone = await emptyBook();
  phone.network = (method, path) => (method === 'POST' && path === RECORDS ? 'lostReply' : null);
  await spend(phone, '2026-03-05', 10_000);
  phone.network = 'on';
  await phone.open();

  expect(await linesOf(phone, 'report')).toContain('3월에 10,000원 썼어요');
});

it.failing('연결이 끊긴 사이 고친 금액이 다시 켠 뒤 리포트에서 옛 금액으로 돌아가지 않는다 (#312)', async () => {
  on('2026-03-10');
  const phone = await emptyBook();
  await spend(phone, '2026-03-05', 10_000);
  phone.network = 'off';
  phone.app.ledger.useLedger.getState().update(phone.records[0].id, { amount: 25_000 });
  await phone.quiet();
  expect(await linesOf(phone, 'report')).toContain('3월에 25,000원 썼어요');
  phone.network = 'on';
  await phone.open();

  expect(await linesOf(phone, 'report')).toContain('3월에 25,000원 썼어요');
});

it('기록 목록을 받다 500 이 나면 마지막으로 본 숫자를 그대로 보여 준다', async () => {
  on('2026-03-10');
  const phone = await emptyBook();
  await fill(phone, [['2026-02-05', 20_000], ['2026-03-05', 10_000]]);
  const before = await linesOf(phone, 'report');
  phone.network = (method, path) => (method === 'GET' && path.startsWith(RECORDS) ? 500 : null);
  await phone.open();

  expect(phone.connected).toBe(false);
  expect(await linesOf(phone, 'report')).toEqual(before);
});

it('리포트를 열어 둔 채 적거나 지우면 화면의 숫자가 바로 바뀐다', async () => {
  on('2026-03-10');
  const phone = await emptyBook();
  await spend(phone, '2026-03-05', 10_000);
  const report = await show(phone, 'report');
  phone.network = 'off';
  const id = await spend(phone, '2026-03-06', 5_000);
  expect(report.lines).toContain('3월에 15,000원 썼어요');
  phone.app.ledger.useLedger.getState().remove(id);
  await report.settle();
  expect(report.lines).toContain('3월에 10,000원 썼어요');
  report.close();
});
