import { monthKey, toDateKey } from '@/shared/lib/format';

import { Phone } from '../phone';
import { after, clearExamples, emptyBook, fill, linesOf, on, show, spend, withScreens } from './helpers';

afterEach(() => jest.useRealTimers());

const CARD = ['식비', '카페·간식', '교통', '쇼핑'];
const categoryLines = (lines: string[]) => lines.filter((t) => CARD.includes(t));

describe('적은 기록이 숫자에 그대로 보인다', () => {
  it('이번 달에 적은 지출의 합이 홈 「쓴 돈」 · 리포트 첫 문장 · 카테고리 줄에 같게 보이고, 수입과 지난달 것은 섞이지 않는다', async () => {
    on('2026-03-15');
    const phone = await emptyBook();
    await fill(phone, [
      ['2026-03-02', 30_000, '마트'],
      ['2026-03-10', 10_000, '분식'],
      ['2026-03-10', 10_000, '커피', 'cafe'],
      ['2026-02-28', 7_000, '지난달'],
    ]);
    await spend(phone, '2026-03-05', 900_000, { type: 'income', categoryId: 'salary' });

    const home = await linesOf(phone, 'home');
    const report = await linesOf(phone, 'report');

    expect(after(home, '쓴 돈')).toBe('50,000원');
    expect(after(home, '남은 예산')).toBe('1,150,000원');
    expect(report).toContain('3월에 50,000원 썼어요');
    expect(report.slice(report.indexOf('식비'), report.indexOf('식비') + 4)).toEqual(['식비', '2건', '40,000원', '80%']);
    expect(report.slice(report.indexOf('카페·간식'), report.indexOf('카페·간식') + 4)).toEqual(['카페·간식', '1건', '10,000원', '20%']);
    expect(report).not.toContain('수입');
  });

  it('기록을 고치거나 다른 달로 옮기거나 지우면 홈과 리포트의 금액이 바로 따라온다', async () => {
    on('2026-03-15');
    const phone = await emptyBook();
    const ledger = () => phone.app.ledger.useLedger.getState();
    await fill(phone, [['2026-03-02', 30_000, '마트'], ['2026-03-03', 5_000, '커피', 'cafe'], ['2026-03-04', 1_000, '버스', 'transport']]);
    const seen = async () => [after(await linesOf(phone, 'home'), '쓴 돈'), (await linesOf(phone, 'report'))[1]];
    const idOf = (merchant: string) => phone.records.find((t) => t.merchant === merchant)!.id;

    ledger().update(idOf('마트'), { amount: 20_000 });
    await phone.quiet();
    expect(await seen()).toEqual(['26,000원', '3월에 26,000원 썼어요']);

    ledger().update(idOf('커피'), { date: '2026-02-03' });
    await phone.quiet();
    expect(await seen()).toEqual(['21,000원', '3월에 21,000원 썼어요']);

    ledger().remove(idOf('버스'));
    await phone.quiet();
    expect(await seen()).toEqual(['20,000원', '3월에 20,000원 썼어요']);
    await phone.open();
    expect(await seen()).toEqual(['20,000원', '3월에 20,000원 썼어요']);
  });

  it('카테고리가 많은 순으로 서고, 직접 만든 카테고리는 이름을 고치면 리포트에서도 바뀐다', async () => {
    on('2026-03-15');
    const phone = await emptyBook();
    const categories = () => phone.app.category.useCategoryStore.getState();
    categories().add({ label: '화방', icon: 'book', tint: 'mint', tintSoft: 'mintSoft' });
    await phone.quiet();
    const { id } = categories().categories.find((c) => c.label === '화방')!;
    await fill(phone, [['2026-03-01', 1_000, '', 'cafe'], ['2026-03-02', 9_000, '물감', id], ['2026-03-03', 5_000]]);
    categories().update(id, { label: '그림' });
    await phone.quiet();
    await phone.open();

    const report = await linesOf(phone, 'report');
    expect(report.filter((t) => ['그림', '화방', '식비', '카페·간식'].includes(t))).toEqual(['그림', '식비', '카페·간식']);
  });

  it('카테고리를 여러 개 지워도 그 기록은 앱을 다시 켜면 리포트에서 「기타」 한 줄로 모이고 합계는 그대로다', async () => {
    on('2026-03-15');
    const phone = await emptyBook();
    const categories = () => phone.app.category.useCategoryStore.getState();
    for (const label of ['화방', '낚시']) categories().add({ label, icon: 'book', tint: 'mint', tintSoft: 'mintSoft' });
    await phone.quiet();
    const own = categories().categories.filter((c) => ['화방', '낚시'].includes(c.label));
    await fill(phone, own.map((c, i) => [`2026-03-0${i + 1}`, 5_000, c.label, c.id] as const));
    for (const c of own) categories().remove(c.id);
    await phone.quiet();
    await phone.open();

    const report = await linesOf(phone, 'report');
    expect(report).toContain('3월에 10,000원 썼어요');
    expect(report.filter((t) => t === '기타')).toHaveLength(1);
    expect(after(report, '기타')).toBe('2건');
  });
});

describe('홈 요약', () => {
  it('지난달 비교 줄은 지난달 같은 날짜까지만 견주고, 누르면 리포트로 간다', async () => {
    on('2026-03-10');
    const phone = await emptyBook();
    await fill(phone, [['2026-02-10', 50_000], ['2026-02-11', 500_000], ['2026-03-10', 20_000]]);

    const home = await show(phone, 'home');
    expect(home.lines).toContain('지난달 같은 기간보다 30,000원 덜 쓰는 중');
    await home.press('지난달 같은 기간보다 30,000원 덜 쓰는 중');
    expect(home.went).toEqual(['/stats/trend']);
    home.close();

    await spend(phone, '2026-03-09', 45_000);
    expect(await linesOf(phone, 'home')).toContain('지난달 같은 기간보다 15,000원 더 쓰는 중');
  });

  it('날짜순으로 적으면 「최근 기록」에 가장 최근 4건이 새 것부터 보인다', async () => {
    on('2026-03-15');
    const phone = await emptyBook();
    await fill(phone, ['가', '나', '다', '라', '마'].map((name, i) => [`2026-03-0${i + 1}`, 1_000, `${name}가게`] as const));

    const home = await linesOf(phone, 'home');
    expect(home.filter((t) => t.endsWith('가게'))).toEqual(['마가게', '라가게', '다가게', '나가게']);
  });

  it.failing('지난달 날짜로 방금 적은 기록이 오늘 기록보다 「최근 기록」 위에 오지 않는다 (#318)', async () => {
    on('2026-03-15');
    const phone = await emptyBook();
    await fill(phone, [['2026-03-15', 1_000, '오늘가게'], ['2026-02-01', 1_000, '지난달가게']]);

    expect((await linesOf(phone, 'home')).filter((t) => t.endsWith('가게'))).toEqual(['오늘가게', '지난달가게']);
  });

  it('달이 바뀐 첫 7일에만 지난달 결산 안내가 보이고, 누르면 월 결산으로 간다', async () => {
    on('2026-01-07');
    const phone = await emptyBook();
    const home = await show(phone, 'home');
    await home.pressRow('12월 결산이 나왔어요');
    expect(home.went).toEqual(['/monthly']);
    home.close();

    on('2026-01-08');
    expect(await linesOf(phone, 'home')).not.toContain('12월 결산이 나왔어요');
  });
});

describe('리포트', () => {
  it('월 평균은 끝난 달만으로 내고, 막대를 누르면 그 달로 간다', async () => {
    on('2026-03-15');
    const phone = await emptyBook();
    await fill(phone, [['2026-01-31', 100_000], ['2026-02-01', 200_000, '', 'cafe'], ['2026-03-01', 999_000]]);

    const report = await show(phone, 'report');
    expect(report.lines).toContain('월 평균 150,000원 · 1–2월 · 3월 15일까지');
    await report.press('2월 200,000원 썼어요');
    expect(report.lines).toContain('2월에 200,000원 썼어요');
    expect(report.lines).toContain('월 평균 150,000원 · 1–2월');
    expect(categoryLines(report.lines)).toEqual(['카페·간식']);
    await report.press('이전 달');
    expect(report.lines).toContain('1월에 100,000원 썼어요');
    report.close();
  });

  it('지난달 같은 날짜까지와 견줘 가장 크게 달라진 카테고리 하나를 말한다', async () => {
    on('2026-03-10');
    const phone = await emptyBook();
    await fill(phone, [
      ['2026-02-05', 50_000], ['2026-02-20', 900_000],
      ['2026-02-05', 80_000, '', 'cafe'], ['2026-03-05', 60_000], ['2026-03-05', 20_000, '', 'cafe'],
    ]);

    const report = await show(phone, 'report');
    expect(report.lines).toContain('카페·간식이 지난달 이맘때보다 60,000원 줄었어요');
    await report.press('이전 달');
    expect(report.lines.some((t) => t.includes('지난달보다'))).toBe(false);
    report.close();
  });

  it('카테고리 줄을 누르면 그 달 · 그 카테고리로 걸러진 내역이 열린다', async () => {
    on('2026-03-15');
    const phone = withScreens(new Phone());
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    phone.extras.filter = () => require('@/entities/filter/store');
    await phone.open();
    await clearExamples(phone);
    await fill(phone, [['2026-02-05', 3_000], ['2026-02-06', 2_000, '', 'cafe']]);

    const report = await show(phone, 'report', { ym: '2026-02' });
    await report.pressRow('카페·간식');
    expect(report.went).toEqual([{ pathname: '/history', params: { ym: '2026-02' } }]);
    report.close();
    const { useFilter } = phone.extra<typeof import('@/entities/filter/store')>('filter');
    expect(useFilter.getState().filter).toMatchObject({ range: 'month', categoryIds: ['cafe'], methodIds: [], type: 'all' });
  });

  it('가게는 띄어쓰기 · 대소문자가 달라도 한 줄로 묶이고, 많이 쓴 8곳만 펼쳐지며 이름 없는 기록은 맨 아래다', async () => {
    on('2026-03-15');
    const phone = await emptyBook();
    await fill(phone, [
      ['2026-03-01', 50_000, 'Blue Cup'], ['2026-03-02', 40_000, 'bluecup'], ['2026-03-03', 200_000, ''],
      ...Array.from({ length: 9 }, (_, i) => ['2026-03-04', 9_000 - i * 1_000, `가게${i + 1}`] as const),
    ]);

    const report = await show(phone, 'report');
    await report.press('가게');
    const stores = () => report.lines.filter((t) => /^(가게\d|blue ?cup|나머지 가게|가게 이름 없이)/i.test(t));
    expect(stores()).toHaveLength(10);
    expect(stores()[0]).toMatch(/^blue ?cup$/i);
    expect(after(report.lines, stores()[0])).toBe('2건');
    expect(stores().slice(1)).toEqual([...Array.from({ length: 7 }, (_, i) => `가게${i + 1}`), '나머지 가게 2곳', '가게 이름 없이 적은 기록']);
    expect(report.lines[report.lines.indexOf('나머지 가게 2곳') + 2]).toBe('3,000원');

    await report.pressRow('나머지 가게 2곳');
    expect(stores().slice(-3)).toEqual(['가게8', '가게9', '가게 이름 없이 적은 기록']);
    report.close();
  });

  const searchAfter = async (phone: Phone, store: string) => {
    const report = await show(phone, 'report');
    await report.press('가게');
    const count = after(report.lines, store)!;
    await report.pressRow(store);
    const [to] = report.went as { pathname: string; params: Record<string, string> }[];
    report.close();
    expect(to.pathname).toBe('/history/search');

    return { count, found: (await linesOf(phone, 'search', to.params)).find((t) => t.includes('검색 결과')) };
  };

  it('가게 줄을 누르면 그 달만 검색해 리포트와 같은 건수가 나온다', async () => {
    on('2026-03-15');
    const phone = await emptyBook();
    await fill(phone, [['2026-02-01', 1_000, '빵집'], ['2026-03-01', 1_000, '빵집'], ['2026-03-02', 2_000, '빵집']]);

    expect(await searchAfter(phone, '빵집')).toEqual({ count: '2건', found: '3월 검색 결과 2건' });
  });

  it.failing('띄어쓰기가 다르게 적힌 가게도 줄을 누르면 리포트와 같은 건수가 나온다 (#331)', async () => {
    on('2026-03-15');
    const phone = await emptyBook();
    await fill(phone, [['2026-03-01', 1_000, '동네빵집'], ['2026-03-02', 2_000, '동네빵집']]);
    await spend(phone, '2026-03-03', 3_000, { merchant: '동네 빵집' });

    expect(await searchAfter(phone, '동네 빵집')).toEqual({ count: '3건', found: '3월 검색 결과 3건' });
  });

  it('결제일이 된 고정지출은 자동으로 적혀 리포트의 고정 지출 줄과 이번 달 지출에 한 번만 들어간다', async () => {
    const today = toDateKey(new Date());
    const phone = await emptyBook();
    phone.app.recurring.useRecurring.getState().add({
      id: 'rec-1', name: '월세', amount: 300_000, cycleDay: 1, categoryId: 'living', paymentMethodId: null,
      autoRecord: true, remindBeforeDays: 0, lastRecordedMonth: null,
    });
    await spend(phone, today, 100_000);
    await phone.quiet();
    await phone.open();
    await phone.open();

    const month = `${Number(monthKey(new Date()).slice(5))}월`;
    const report = await linesOf(phone, 'report');
    expect(report).toContain(`${month}에 400,000원 썼어요`);
    expect(report).toContain(`${month} 300,000원 나감 · 지출의 75% · 매월 300,000원`);
  });
});

describe('월 결산', () => {
  it('지난달부터 열려 지출 · 무지출 · 추정 절약 · 하루 평균 · 전월 대비가 기록과 맞는다', async () => {
    on('2026-03-15');
    const phone = await emptyBook();
    await fill(phone, [
      ['2026-01-10', 50_000], ['2026-01-11', 20_000, '', 'cafe'],
      ['2026-02-01', 40_000], ['2026-02-02', 10_000, '', 'cafe'], ['2026-02-03', 20_000, '', 'cafe'],
      ['2026-02-04', 10_000, '', 'transport'], ['2026-02-05', 15_000], ['2026-02-05', 5_000],
    ]);

    const lines = await linesOf(phone, 'monthly');
    const from = (label: string, count: number) => lines.slice(lines.lastIndexOf(label), lines.lastIndexOf(label) + count);

    expect(lines).toContain('2026년 2월');
    expect(from('지출', 3)).toEqual(['지출', '100,000원', '지난달보다 30,000원 더 썼어요']);
    expect(from('무지출', 3)).toEqual(['무지출', '23일', '지난달 20일']);
    expect(from('추정 절약', 2)).toEqual(['추정 절약', '460,000원']);
    expect(from('하루 평균', 2)).toEqual(['하루 평균', '20,000원']);
    expect(from('식비', 3)).toEqual(['식비', '60% · +20%', '60,000원']);
    expect(from('카페·간식', 3)).toEqual(['카페·간식', '30% · +50%', '30,000원']);
    expect(from('교통', 3)).toEqual(['교통', '10% · 처음', '10,000원']);
    expect(lines.at(-3)).toContain('카페·간식이 지난달보다 50% 늘었어요');
  });

  it.failing('가장 크게 늘어난 카테고리 문장의 조사가 이름에 맞는다 (#331)', async () => {
    on('2026-03-15');
    const phone = await emptyBook();
    await fill(phone, [['2026-01-10', 10_000], ['2026-02-10', 20_000]]);

    expect((await linesOf(phone, 'monthly')).join('\n')).toContain('식비가 지난달보다 100% 늘었어요');
  });

  it('이번 달로 옮기면 지난달 같은 기간과 견주고, 카테고리 금액이 리포트와 같다', async () => {
    on('2026-03-10');
    const phone = await emptyBook();
    await fill(phone, [['2026-02-05', 50_000], ['2026-02-25', 70_000], ['2026-03-05', 30_000, '', 'cafe']]);

    const monthly = await show(phone, 'monthly');
    await monthly.press('다음 달');
    expect(monthly.lines).toContain('2026년 3월');
    expect(monthly.lines).toContain('지난달 같은 기간보다 20,000원 덜 쓰는 중');
    const amountOf = (lines: string[]) => lines.slice(lines.indexOf('카페·간식')).find((t) => t.endsWith('원'));
    expect(amountOf(monthly.lines)).toBe('30,000원');
    monthly.close();
    expect(amountOf(await linesOf(phone, 'report'))).toBe('30,000원');
  });

  it.failing('진행 중인 달의 카테고리 전월 대비도 지난달 같은 기간과 견준다 (#331)', async () => {
    on('2026-03-10');
    const phone = await emptyBook();
    await fill(phone, [['2026-02-05', 50_000], ['2026-02-25', 150_000], ['2026-03-05', 100_000]]);

    const monthly = await show(phone, 'monthly');
    await monthly.press('다음 달');
    const { lines } = monthly;
    monthly.close();
    expect(lines).toContain('지난달 같은 기간보다 50,000원 더 쓰는 중');
    expect(after(lines, '식비')).toBe('100% · +100%');
  });
});

describe('결산 공유 카드', () => {
  const cardWithAmount = async (phone: Phone) => {
    const share = await show(phone, 'share');
    const hidden = share.lines;
    await share.pressSwitch('금액도 보여 주기');
    const shown = share.lines;
    share.close();

    return { hidden, shown };
  };

  it('금액을 가린 채 열리고, 켜면 이번 달 지출과 덜 쓴 금액이 보인다', async () => {
    on('2026-03-10');
    const phone = await emptyBook();
    await fill(phone, [['2026-02-05', 50_000], ['2026-03-08', 20_000, '비밀가게']]);
    const { hidden, shown } = await cardWithAmount(phone);

    expect(hidden).toContain('3월 가계부 결산');
    expect(hidden).toContain('무지출 8일 달성');
    expect(hidden.join()).not.toMatch(/원|비밀가게/);
    expect(shown.slice(shown.indexOf('지난달보다'), shown.indexOf('지난달보다') + 2)).toEqual(['지난달보다', '30,000원 아꼈어요']);
    expect(after(shown, '총 지출')).toBe('20,000');
    expect(shown.join()).not.toContain('비밀가게');
  });

  it.failing('지난달보다 더 쓴 달의 카드는 이번 달 지출 앞에 「지난달보다」를 붙이지 않는다 (#331)', async () => {
    on('2026-03-10');
    const phone = await emptyBook();
    await fill(phone, [['2026-02-05', 20_000], ['2026-03-08', 50_000]]);
    const { shown } = await cardWithAmount(phone);

    expect(shown[shown.indexOf('50,000원 썼어요') - 1]).toBe('이번 달');
  });
});
