import { Person, Phone } from '../phone';
import { after, clearExamples, emptyBook, fill, linesOf, on, withScreens } from './helpers';

afterEach(() => jest.useRealTimers());

async function sameOwner(): Promise<{ first: Phone; second: Phone }> {
  const person = new Person();
  const first = await emptyBook();
  await first.login(person);
  const second = withScreens(new Phone());
  await second.open();
  await clearExamples(second);
  await second.login(person);

  return { first, second };
}

it('여러 달에 걸친 기록 45건을 적으면 다른 폰의 리포트와 월 결산에 같은 문장 · 금액 · 비율이 보인다', async () => {
  on('2026-03-10');
  const { first, second } = await sameOwner();
  await fill(first, Array.from({ length: 45 }, (_, i) => {
    const month = String((i % 3) + 1).padStart(2, '0');
    const day = String((i % 9) + 1).padStart(2, '0');

    return [`2026-${month}-${day}`, 1_000 + i * 137, `가게${i % 4}`, ['food', 'cafe', 'transport', 'etc'][i % 4]] as const;
  }));
  await second.open();

  const report = await linesOf(first, 'report');
  const total = Array.from({ length: 45 }, (_, i) => (i % 3 === 2 ? 1_000 + i * 137 : 0)).reduce((a, b) => a + b);
  expect(report).toContain(`3월에 ${total.toLocaleString('ko-KR')}원 썼어요`);
  expect((await linesOf(second, 'report')).filter((t) => !t.includes('매월'))).toEqual(report.filter((t) => !t.includes('매월')));
  expect(await linesOf(second, 'monthly')).toEqual(await linesOf(first, 'monthly'));
});

it('다른 폰에서 금액 · 날짜를 고치고 지운 것이 다시 켠 폰의 지난달 비교까지 따라온다', async () => {
  on('2026-03-10');
  const { first, second } = await sameOwner();
  await fill(first, [['2026-02-05', 50_000, '가'], ['2026-03-05', 10_000, '나'], ['2026-03-06', 90_000, '다']]);
  await second.open();
  const ledger = second.app.ledger.useLedger.getState();
  const idOf = (merchant: string) => second.records.find((t) => t.merchant === merchant)!.id;
  ledger.update(idOf('가'), { amount: 60_000 });
  ledger.update(idOf('나'), { date: '2026-02-06' });
  ledger.remove(idOf('다'));
  await second.quiet();
  await fill(second, [['2026-03-07', 30_000, '라']]);
  await first.open();

  const home = await linesOf(first, 'home');
  expect(after(home, '쓴 돈')).toBe('30,000원');
  expect(home).toContain('지난달 같은 기간보다 40,000원 덜 쓰는 중');
});

it('두 폰이 같은 순간에 적은 지출이 모두 이번 달 합계에 한 번씩 들어간다', async () => {
  on('2026-03-10');
  const { first, second } = await sameOwner();
  await Promise.all([first, second].flatMap((phone, i) => [
    fill(phone, [['2026-03-05', 1_000 * (i + 1)]]),
    fill(phone, [['2026-03-05', 10_000 * (i + 1), '', 'cafe']]),
  ]));
  await Promise.all([first.open(), second.open()]);

  for (const phone of [first, second]) expect(await linesOf(phone, 'report')).toContain('3월에 33,000원 썼어요');
});
