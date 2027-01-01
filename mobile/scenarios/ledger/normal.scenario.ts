import { won } from '@/shared/lib/format';

import { savedOn } from '../server';
import {
  CAFE,
  daysAgo,
  edit,
  eraseOnScreen,
  expectRows,
  fillIn,
  FOOD,
  lastMonth,
  ledger,
  methodId,
  newPhone,
  openPage,
  record,
  recordOf,
  SALARY,
  spent,
  thisMonth,
  today,
  totals,
  undo,
  User,
  write,
} from './helpers';

const first = `${thisMonth}-01`;

describe('기록하기 · 고치기 · 지우기', () => {
  it('숫자판으로 지출을 적어 저장하면 고른 분류 · 결제수단 · 가게 · 메모 · 날짜 그대로 서버에 남는다', async () => {
    const phone = await newPhone();
    await write(phone, {
      amount: 12_500, category: '여행', method: '국민카드', merchant: ' 제주식당 ', memo: ' 첫날 점심 ', date: `${lastMonth}-03`,
    });
    const [saved] = (await savedOn(phone.guest()!)).records;

    expect(saved).toMatchObject({ amount: 12_500, categoryCode: 'DC021', memo: '첫날 점심', merchant: '제주식당', transactionDate: `${lastMonth}-03` });
    expect(String(saved.paymentMethodId)).toBe(methodId(phone, '국민카드'));
    expect(phone.app.session.useSession.getState().flash?.message).toBe('12,500원 지출을 기록했어요');
    await phone.open();
    expect(recordOf(phone, '제주식당')).toMatchObject({ type: 'expense', categoryId: 'travel', paymentMethodId: methodId(phone, '국민카드') });
  });

  it('수입을 적으면 결제수단 없이 저장되고 이번 달 수입 합계에만 들어간다', async () => {
    const phone = await newPhone();
    await write(phone, { amount: 4500, merchant: '점심' });
    await write(phone, { type: '수입', amount: 3_000_000, merchant: '회사' });
    const saved = (await savedOn(phone.guest()!)).records.find((r) => r.merchant === '회사')!;

    expect(saved).toMatchObject({ categoryCode: SALARY, paymentMethodId: null });
    expect(await totals(phone)).toEqual({ spend: '4,500원', income: '3,000,000원' });
  });

  it('거래 상세에서 수정으로 들어가 금액 · 분류 · 가게 · 메모 · 날짜를 바꾸면 상세와 서버, 다시 켠 뒤까지 바뀐다', async () => {
    const phone = await newPhone();
    await write(phone, { amount: 4500, category: '식비', merchant: '점심', memo: '김밥' });
    const detail = await openPage(phone, `/transaction/${recordOf(phone, '점심').id}`);
    await detail.press('수정');
    const page = await detail.follow();
    await fillIn(page, { amount: 7000, category: '교통', merchant: '택시', memo: '야근', date: `${lastMonth}-15` });
    await page.press('수정하기');
    page.close();
    const seen = await openPage(phone, `/transaction/${recordOf(phone, '택시').id}`);

    expect(seen.texts).toEqual(expect.arrayContaining(['택시', expect.stringMatching(/^-7,000원/), '교통', '야근']));
    seen.close();
    await phone.open();
    await expectRows(phone, [`택시|7000|${lastMonth}-15|야근`]);
    expect(recordOf(phone, '택시').categoryId).toBe('transport');
  });

  it('거래 상세의 큰 금액 끝에 「원」이 한 번만 붙는다 (#324)', async () => {
    const phone = await newPhone();
    await write(phone, { amount: 4500, merchant: '점심' });
    const page = await openPage(phone, `/transaction/${recordOf(phone, '점심').id}`);
    const { texts } = page;
    page.close();

    expect(texts).toContain('-4,500원');
  });

  it('고치는 화면에서 숫자부터 누르면 새 금액이 되고, 지우기부터 누르면 원래 금액에 이어 고친다', async () => {
    const phone = await newPhone();
    await write(phone, { amount: 4500, merchant: '점심' });
    const path = { id: recordOf(phone, '점심').id };
    const fresh = await openPage(phone, '/add', path);
    await fresh.press('9', '00');
    expect(fresh.texts).toContain('900원');
    fresh.close();

    const joined = await openPage(phone, '/add', path);
    await joined.press('지우기', '7', '수정하기');
    joined.close();
    await expectRows(phone, [`점심|4507|${today}|`]);
  });

  it('지출을 수입으로 바꾸면 결제수단이 비고 합계가 지출에서 수입으로 옮겨 간다', async () => {
    const phone = await newPhone();
    await write(phone, { amount: 30_000, category: '쇼핑', method: '현금', merchant: '중고거래' });
    const page = await openPage(phone, '/add', { id: recordOf(phone, '중고거래').id });
    await page.press('수입', '수정하기');
    page.close();
    await phone.open();

    expect(recordOf(phone, '중고거래')).toMatchObject({ type: 'income', paymentMethodId: null });
    expect(await totals(phone)).toEqual({ spend: '0원', income: '30,000원' });
  });

  it('기록을 지우면 묻지 않고 닫히며, 서버에서도 지워져 다시 켜도 없다', async () => {
    const phone = await newPhone();
    await write(phone, { amount: 4500, merchant: '점심' });
    await write(phone, { amount: 9000, merchant: '저녁' });
    await eraseOnScreen(phone, '점심');

    expect(await totals(phone)).toEqual({ spend: '9,000원', income: '0원' });
    await phone.open();
    await expectRows(phone, [`저녁|9000|${today}|`]);
  });

  it('지운 기록을 되돌리면 같은 내용으로 한 건만 있고, 그 뒤 고치고 지우는 것도 된다', async () => {
    const phone = await newPhone();
    await write(phone, { amount: 4500, category: '교육', method: '국민카드', merchant: '학원', memo: '교재', date: `${lastMonth}-20` });
    const { id: _id, captureKey: _key, ...before } = recordOf(phone, '학원');
    await eraseOnScreen(phone, '학원');
    await undo(phone);
    const { id: _next, captureKey: _nextKey, ...after } = recordOf(phone, '학원');

    expect(after).toEqual(before);
    await phone.open();
    await expectRows(phone, [`학원|4500|${lastMonth}-20|교재`]);
    await edit(phone, '학원', { amount: 5000 });
    await expectRows(phone, [`학원|5000|${lastMonth}-20|교재`]);
    await eraseOnScreen(phone, '학원');
    await phone.open();
    await expectRows(phone, []);
  });

  it('자동으로 적힌 고정지출 기록을 지웠다 되돌리면 다시 켜도 이번 달에 한 건이다', async () => {
    const phone = await newPhone();
    phone.app.recurring.useRecurring.getState().add({
      id: 'rent', name: '월세', amount: 500_000, cycleDay: 1, categoryId: 'living', paymentMethodId: null,
      autoRecord: true, remindBeforeDays: 3, lastRecordedMonth: null,
    });
    await phone.quiet();
    await phone.open();
    expect(recordOf(phone, '월세').source).toBe('recurring');
    await eraseOnScreen(phone, '월세');
    await undo(phone);
    await phone.open();

    await expectRows(phone, [`월세|500000|${first}|`]);
  });

  it('새 기록의 결제수단은 마지막으로 쓴 것이 골라져 있다', async () => {
    const phone = await newPhone();
    await write(phone, { amount: 1000, method: '국민카드', merchant: '어제', date: daysAgo(5) });
    await write(phone, { amount: 1000, method: '현금', merchant: '오늘' });
    await write(phone, { amount: 1000, merchant: '그대로' });

    expect(recordOf(phone, '그대로').paymentMethodId).toBe(methodId(phone, '현금'));
  });
});

describe('내역', () => {
  /** 지난달 2건, 이번 달 1일에 3건 · 오늘 1건. */
  async function filled() {
    const phone = await newPhone();
    const card = methodId(phone, '국민카드');
    await phone.record({ amount: 70_000, merchant: '지난장보기', date: `${lastMonth}-10` });
    await phone.record({ amount: 200_000, merchant: '지난용돈', type: 'income', categoryId: 'salary', date: `${lastMonth}-11` });
    await phone.record({ amount: 10_000, merchant: '점심', paymentMethodId: card, date: first });
    await phone.record({ amount: 5000, merchant: '버스', categoryId: 'transport', paymentMethodId: card, date: first });
    await phone.record({ amount: 300_000, merchant: '월급', type: 'income', categoryId: 'salary', date: first });
    await phone.record({ amount: 2000, merchant: '붕어빵', memo: 'Winter 간식', categoryId: 'cafe', date: today });

    return phone;
  }

  const shops = ['지난장보기', '지난용돈', '점심', '버스', '월급', '붕어빵'];
  const seenIn = (texts: string[]) => shops.filter((shop) => texts.includes(shop));

  async function filtered(phone: Awaited<ReturnType<typeof filled>>, ...chips: string[]) {
    const filter = await openPage(phone, '/history/filter');
    await filter.press('초기화', ...chips);
    const button = filter.texts[filter.texts.length - 1];
    await filter.press(button);
    filter.close();
    const page = await openPage(phone, '/history');
    const seen = { button, shops: seenIn(page.texts), spend: page.after('지출'), income: page.after('수입') };
    page.close();

    return seen;
  }

  it('이번 달 합계는 이번 달 줄의 합이고, 날짜 줄에는 그날 쓴 돈만 더해진다', async () => {
    const phone = await filled();
    const page = await openPage(phone, '/history');
    const { texts } = page;

    expect(seenIn(texts)).toEqual(['점심', '버스', '월급', '붕어빵']);
    expect([page.after('지출'), page.after('수입')]).toEqual(['17,000원', '300,000원']);
    const [m, d] = first.split('-').slice(1).map(Number);
    const head = texts.findIndex((t) => t.startsWith(`${m}월 ${d}일 `));
    expect(texts[head + 1]).toBe(spent(today === first ? 17_000 : 15_000));
    page.close();
  });

  it('월 선택에서 지난달을 고르면 지난달 기록과 합계로 바뀐다', async () => {
    const phone = await filled();
    const page = await openPage(phone, '/history');
    const [y, m] = lastMonth.split('-').map(Number);
    await page.press('월 선택', `${y}년 ${m}월`);

    expect(seenIn(page.texts)).toEqual(['지난장보기', '지난용돈']);
    expect([page.after('지출'), page.after('수입')]).toEqual(['70,000원', '200,000원']);
    page.close();
  });

  it('유형 · 카테고리 · 결제수단으로 거르면 맞는 기록과 그 합계만 남고, 단추의 건수와 같다', async () => {
    const phone = await filled();

    expect(await filtered(phone, '수입')).toEqual({ button: '내역 1건 보기', shops: ['월급'], spend: '0원', income: '300,000원' });
    expect(await filtered(phone, '식비', '교통')).toEqual({ button: '내역 2건 보기', shops: ['점심', '버스'], spend: '15,000원', income: '0원' });
    expect(await filtered(phone, '국민카드', '교통')).toEqual({ button: '내역 1건 보기', shops: ['버스'], spend: '5,000원', income: '0원' });
    expect(await filtered(phone)).toEqual({ button: '내역 4건 보기', shops: shops.slice(2), spend: '17,000원', income: '300,000원' });
  });

  it('필터 기간을 지난 달 · 최근 3개월 · 전체로 바꾸면 그 기간의 기록이 나온다', async () => {
    const phone = await filled();
    await phone.record({ amount: 1, merchant: '아주예전', date: '2020-01-01' });

    expect(await filtered(phone, '지난 달')).toMatchObject({ button: '내역 2건 보기', shops: ['지난장보기', '지난용돈'], spend: '70,000원' });
    expect(await filtered(phone, '최근 3개월')).toMatchObject({ button: '내역 6건 보기', shops, spend: '87,000원' });
    expect(await filtered(phone, '전체')).toMatchObject({ button: '내역 7건 보기', shops, spend: '87,001원' });
  });

  it('지난달 내역을 보다가 필터를 열면 단추의 건수가 걸러진 뒤 보일 지난달 건수와 같다 (#324)', async () => {
    const phone = await filled();
    const history = await openPage(phone, '/history', { ym: lastMonth });
    await history.press('필터');
    const filter = await history.follow();
    const { texts } = filter;
    filter.close();

    expect(texts).toContain('내역 2건 보기');
  });

  it('가게 · 메모 · 카테고리 이름 어디에 있어도 대소문자 없이 찾고, 최근 것부터 건수와 합계를 보여 준다', async () => {
    const phone = await filled();
    const page = await openPage(phone, '/history/search');
    const look = async (word: string) => {
      await page.type('검색어', word);

      return { shops: page.texts.filter((t) => shops.includes(t)), texts: page.texts };
    };

    expect((await look('winter')).shops).toEqual(['붕어빵']);
    expect((await look('교통')).shops).toEqual(['버스']);
    const food = await look(' 식비 ');
    expect(food.shops).toEqual(['점심', '지난장보기']);
    expect(food.texts).toEqual(expect.arrayContaining(['검색 결과 2건', '총 80,000원']));
    page.close();
  });

  it('검색한 기록을 눌러 고치면 다시 찾았을 때 고친 값이 나온다', async () => {
    const phone = await filled();
    const search = await openPage(phone, '/history/search', { q: '붕어빵' });
    await search.press('붕어빵');
    const detail = await search.follow();
    await detail.press('수정');
    const page = await detail.follow();
    await fillIn(page, { amount: 2500 });
    await page.press('수정하기');
    page.close();
    const again = await openPage(phone, '/history/search', { q: '붕어빵' });

    expect(again.texts).toEqual(expect.arrayContaining(['검색 결과 1건', '총 2,500원', '-2,500원']));
    again.close();
  });

  it('달력의 달 합계는 목록과 같고, 날짜를 누르면 그날 기록이, 이전 달로 가면 지난달 합계가 나온다', async () => {
    const phone = await filled();
    const page = await openPage(phone, '/history/calendar');
    expect({ spend: page.after('지출'), income: page.after('수입') }).toEqual(await totals(phone));
    if (today !== first) {
      expect(seenIn(page.texts)).toEqual(['붕어빵']);
      await page.press('1일 수입 300,000원 지출 15,000원');
    }
    expect(seenIn(page.texts)).toEqual(expect.arrayContaining(['점심', '버스', '월급']));

    await page.press('이전 달');
    expect({ spend: page.after('지출'), income: page.after('수입') }).toEqual({ spend: '70,000원', income: '200,000원' });
    page.close();
  });

  it('기록의 날짜를 지난달로 옮기면 두 달의 합계가 함께 바뀐다', async () => {
    const phone = await filled();
    await edit(phone, '붕어빵', { date: `${lastMonth}-28` });
    await phone.open();

    expect((await totals(phone)).spend).toBe('15,000원');
    expect((await totals(phone, lastMonth)).spend).toBe('72,000원');
  });
});

describe('가게 기록', () => {
  it('거래 상세의 「관련 기록」 건수와 평소 금액이, 눌러서 연 목록의 건수 · 합계와 맞는다', async () => {
    const phone = await newPhone();
    await phone.record({ amount: 4000, merchant: '스타벅스 강남점', date: `${lastMonth}-01` });
    await phone.record({ amount: 6000, merchant: '스타벅스 역삼점', date: `${lastMonth}-02` });
    await phone.record({ amount: 9000, merchant: '스타벅스', type: 'income', categoryId: 'etc', date: today });
    await phone.record({ amount: 5500, merchant: '스타벅스 역삼점', date: today });
    const now = phone.records.find((t) => t.amount === 5500)!;
    const detail = await openPage(phone, `/transaction/${now.id}`);
    expect(detail.texts).toEqual(expect.arrayContaining(['스타벅스에서 쓴 돈', '이번 달 1번 · 평소 5,000원', '3건']));
    await detail.press('스타벅스에서 쓴 돈');
    const list = await detail.follow();

    expect(list.texts).toEqual(expect.arrayContaining(['3건', `총 ${won(15_500)}원`]));
    expect(list.texts).not.toContain('+9,000원');
    list.close();
  });

  it('가게 이름이 없는 기록은 이번 달 같은 카테고리의 기록을 모아 보여 준다', async () => {
    const phone = await newPhone();
    await phone.record({ amount: 1000, date: first });
    await phone.record({ amount: 2000, merchant: '김밥집', date: first });
    await phone.record({ amount: 4000, merchant: '버스', categoryId: 'transport', date: first });
    await phone.record({ amount: 8000, merchant: '지난김밥', date: `${lastMonth}-01` });
    const detail = await openPage(phone, `/transaction/${phone.records.find((t) => t.amount === 1000)!.id}`);
    expect(detail.texts).toEqual(expect.arrayContaining(['이번 달 식비', '2번 · 3,000원', '2건']));
    await detail.press('이번 달 식비');
    const list = await detail.follow();

    expect(list.texts).toEqual(expect.arrayContaining(['2건', '총 3,000원', '김밥집']));
    list.close();
  });

  it('같은 가게 기록 하나를 지우면 남은 기록의 건수와 평소 금액도 줄어든다', async () => {
    const phone = await newPhone();
    await phone.record({ amount: 10_000, merchant: '김밥집', date: `${lastMonth}-01` });
    await phone.record({ amount: 2000, merchant: '김밥집', date: `${lastMonth}-02` });
    await phone.record({ amount: 3000, merchant: '김밥집', date: today });
    ledger(phone).remove(phone.records.find((t) => t.amount === 10_000)!.id);
    await phone.quiet();
    const detail = await openPage(phone, `/transaction/${phone.records.find((t) => t.amount === 3000)!.id}`);

    expect(detail.texts).toEqual(expect.arrayContaining(['이번 달 1번 · 평소 2,000원', '2건']));
    detail.close();
  });
});

describe('서버의 조회와 합계', () => {
  it('서버의 달 · 해 · 카테고리 합계는 고치고 지운 뒤 남은 기록의 합과 같다', async () => {
    const user = await User.join();
    await user.write({ amount: 1000, transactionDate: '2026-02-01' });
    await user.write({ amount: 2000, transactionDate: '2026-02-28', categoryCode: CAFE });
    await user.write({ amount: 50_000, transactionDate: '2026-02-15', categoryCode: SALARY });
    await user.write({ amount: 4000, transactionDate: '2026-03-01' });
    await user.write({ amount: 9000, transactionDate: '2025-12-31' });
    const moved = await user.write({ amount: 1, transactionDate: '2026-03-31' });
    const gone = await user.write({ amount: 8000, transactionDate: '2026-02-10' });
    await user.ask('PUT', `/account-books/${moved}`, record({ amount: 500, transactionDate: '2026-02-20' }));
    await user.ask('DELETE', `/account-books/${gone}`);
    type Total = { monthTotalIncome: number; monthTotalExpense: number };
    const month = await user.ask<Total & { weeklySummary: Record<string, { weekTotalExpense: number }> }>(
      'GET', '/account-books/summaries/monthly?year=2026&month=2',
    );
    const year = await user.ask<{ yearTotalIncome: number; yearTotalExpense: number; monthlySummary: Record<string, Total> }>(
      'GET', '/account-books/summaries/yearly?year=2026',
    );
    const byCategory = await user.ask<{ categoryCode: string; totalSpentAmount: number }[]>(
      'GET', '/account-books/summaries/categories?startDate=2026-02-01&endDate=2026-02-28',
    );

    expect(month.data).toMatchObject({ monthTotalIncome: 50_000, monthTotalExpense: 3500 });
    expect(Object.values(month.data.weeklySummary).reduce((sum, w) => sum + w.weekTotalExpense, 0)).toBe(3500);
    expect(year.data).toMatchObject({ yearTotalIncome: 50_000, yearTotalExpense: 7500 });
    expect(year.data.monthlySummary[3]).toMatchObject({ monthTotalIncome: 0, monthTotalExpense: 4000 });
    expect(Object.fromEntries(byCategory.data.map((c) => [c.categoryCode, c.totalSpentAmount]))).toEqual({ [FOOD]: 1500, [CAFE]: 2000, [SALARY]: 50_000 });
  });

  it('서버에 기간 · 분류 · 메모 · 확인 필요로 물으면 양 끝 날을 포함해 맞는 기록만 준다', async () => {
    const user = await User.join();
    await user.write({ merchant: '전날', transactionDate: '2026-01-31' });
    await user.write({ merchant: '첫날', transactionDate: '2026-02-01', memo: '할인 100%' });
    await user.write({ merchant: '끝날', transactionDate: '2026-02-28', categoryCode: CAFE, memo: '할인 100원' });
    await user.write({ merchant: '다음날', transactionDate: '2026-03-01', needsReview: true, source: 'SHORTCUT' });
    const look = async (query: string) =>
      (await user.ask<{ merchant: string }[]>('GET', `/account-books?${query}`)).data.map((r) => r.merchant);

    expect(await look('startDate=2026-02-01&endDate=2026-02-28')).toEqual(['끝날', '첫날']);
    expect(await look('startDate=2026-02-01&endDate=2026-02-01')).toEqual(['첫날']);
    expect(await look(`categoryCode=${CAFE}`)).toEqual(['끝날']);
    expect(await look(`memo=${encodeURIComponent('100%')}`)).toEqual(['첫날']);
    expect(await look('needsReview=true')).toEqual(['다음날']);
    expect(await look(`startDate=2026-02-01&categoryCode=${FOOD}&needsReview=false`)).toEqual(['첫날']);
  });
});
