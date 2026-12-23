import { after, emptyBook, fill, linesOf, on, show, spend } from './helpers';

afterEach(() => jest.useRealTimers());

const has = (lines: string[], part: string) => lines.some((t) => t.includes(part));

describe('기록이 없거나 드물 때', () => {
  it('기록이 하나도 없으면 홈 · 리포트 · 월 결산이 빈 상태로 보이고 지어낸 숫자가 없다', async () => {
    on('2026-03-15');
    const phone = await emptyBook();
    const home = await linesOf(phone, 'home');
    const report = await linesOf(phone, 'report');
    const monthly = await linesOf(phone, 'monthly');

    expect(after(home, '쓴 돈')).toBe('0원');
    expect(has(home, '아직 기록이 없어요')).toBe(true);
    expect(has(home, '지난달 같은 기간')).toBe(false);
    expect(report).toEqual(expect.arrayContaining(['3월에는 기록이 없어요', '아직 기록이 없어요']));
    expect([...report, ...monthly].filter((t) => /\d원|%|NaN|Infinity/.test(t))).toEqual([]);
    expect(monthly).toContain('2026년 2월에 기록이 없어요');
    expect(monthly).not.toContain('결산 공유');
  });

  it('첫 기록보다 앞선 달을 열면 기록이 없다고 하고, 단추를 누르면 첫 기록 달로 간다', async () => {
    on('2026-03-15');
    const phone = await emptyBook();
    await fill(phone, [['2026-02-28', 5_000], ['2026-03-01', 5_000]]);

    const report = await show(phone, 'report', { ym: '2025-12' });
    expect(report.lines).toEqual(expect.arrayContaining(['2025년 12월에는 기록이 없어요', '2월부터 기록이 있어요']));
    await report.press('2월 리포트 보기');
    expect(report.lines).toContain('2월에 5,000원 썼어요');
    report.close();
  });

  it('가운데 한 달을 비우면 그 달은 0원으로 평균에 들어가고 쓴 돈이 없다고 한다', async () => {
    on('2026-03-15');
    const phone = await emptyBook();
    await fill(phone, [['2025-12-05', 90_000], ['2026-02-05', 30_000]]);

    const lines = await linesOf(phone, 'report', { ym: '2026-01' });
    expect(lines).toContain('1월에는 쓴 돈이 없어요');
    expect(lines).toContain('월 평균 45,000원 · 12–1월');
    expect(await linesOf(phone, 'report')).toContain('월 평균 40,000원 · 12–2월 · 3월 15일까지');
  });

  it('앱을 처음 쓴 달에는 평균도 지난달 비교도 말하지 않는다', async () => {
    on('2026-03-15');
    const phone = await emptyBook();
    await fill(phone, [['2026-03-01', 5_000]]);
    const report = await linesOf(phone, 'report');

    expect(report).toContain('평균은 다음 달부터 보여요');
    expect(has([...report, ...(await linesOf(phone, 'home'))], '지난달')).toBe(false);
  });

  it('지난달 기록이 이맘때 뒤에만 있어도 홈과 리포트가 며칠까지 쓴 돈이 없는지 말한다 (#68)', async () => {
    on('2026-03-10');
    const phone = await emptyBook();
    await fill(phone, [['2026-02-20', 50_000], ['2026-03-05', 5_000]]);
    const pages = [await linesOf(phone, 'home'), await linesOf(phone, 'report')];
    const lines = pages.flat();

    for (const page of pages) expect(page).toContain('지난달 10일까지는 쓴 돈이 없어요');

    expect(has(lines, '비교할 수 없어요')).toBe(false);
    expect(has(lines, '지난달 기록이 없어')).toBe(false);
    expect(has(lines, '지난달 1~10일보다')).toBe(false);
    expect(has(lines, '지난달 같은 기간보다')).toBe(false);
  });

  it('지난달 기록이 이맘때 뒤에만 있어도 이번 달 결산이 「첫 기록」이라고 하지 않는다 (#68)', async () => {
    on('2026-03-10');
    const phone = await emptyBook();
    await fill(phone, [['2026-02-20', 50_000], ['2026-03-05', 5_000]]);
    const monthly = await show(phone, 'monthly');
    await monthly.press('다음 달');
    const { lines } = monthly;
    monthly.close();

    expect(lines).toContain('2026년 3월');
    expect(has(lines, '첫 기록이에요')).toBe(false);
  });

  it('바로 앞 달만 비운 달의 결산이 「이번 달 첫 기록」이라고 하지 않는다 (#331)', async () => {
    on('2026-03-10');
    const phone = await emptyBook();
    await fill(phone, [['2025-12-20', 50_000], ['2026-02-05', 5_000]]);

    expect(has(await linesOf(phone, 'monthly'), '첫 기록이에요')).toBe(false);
  });

  it('수입만 적은 달의 월 결산이 기록이 없다고 하지 않는다 (#331)', async () => {
    on('2026-03-10');
    const phone = await emptyBook();
    await fill(phone, [['2026-01-20', 50_000]]);
    await spend(phone, '2026-02-25', 3_000_000, { type: 'income', categoryId: 'salary' });
    const lines = await linesOf(phone, 'monthly');

    expect(lines).toContain('2026년 2월');
    expect(lines).not.toContain('2026년 2월에 기록이 없어요');
  });
});

describe('날짜 끝', () => {
  it('1월에는 지난해 12월과 견주고, 막대와 이전 달이 해를 넘어 이어진다', async () => {
    on('2026-01-05');
    const phone = await emptyBook();
    await fill(phone, [['2025-11-30', 10_000], ['2025-12-05', 30_000], ['2025-12-31', 70_000], ['2026-01-01', 20_000]]);

    expect(await linesOf(phone, 'home')).toContain('지난달 같은 기간보다 10,000원 덜 쓰는 중');
    const report = await show(phone, 'report');
    expect(report.lines.filter((t) => /^\d+월$/.test(t)).slice(-6)).toEqual(['8월', '9월', '10월', '11월', '12월', '1월']);
    await report.press('이전 달');
    expect(report.lines).toContain('2025년 12월에 100,000원 썼어요');
    report.close();
    const monthly = await linesOf(phone, 'monthly');
    expect(monthly).toEqual(expect.arrayContaining(['2025년 12월', '100,000원', '지난달보다 90,000원 더 썼어요']));
  });

  it('31일에는 짧은 지난달의 말일까지 모두 견준다', async () => {
    on('2026-03-31');
    const phone = await emptyBook();
    await fill(phone, [['2026-02-28', 40_000], ['2026-03-31', 10_000]]);

    expect(await linesOf(phone, 'home')).toContain('지난달 같은 기간보다 30,000원 덜 쓰는 중');
    expect(await linesOf(phone, 'report')).toContain('식비가 지난달 이맘때보다 30,000원 줄었어요');
  });

  it('31일에 본 리포트가 지난달에 없는 날짜(1~31일)까지 견줬다고 하지 않는다 (#331)', async () => {
    on('2026-03-31');
    const phone = await emptyBook();
    await fill(phone, [['2026-02-28', 40_000], ['2026-03-31', 10_000]]);
    const report = await linesOf(phone, 'report');

    expect(has(report, '30,000원 덜 썼어요')).toBe(true);
    expect(has(report, '지난달 1~31일')).toBe(false);
  });

  it('윤년 2월 29일의 지출이 2월 합계 · 무지출 · 지난달 비교에 모두 들어간다', async () => {
    on('2028-03-29');
    const phone = await emptyBook();
    await fill(phone, [['2028-02-01', 1_000], ['2028-02-29', 50_000], ['2028-03-29', 1_000]]);

    expect(await linesOf(phone, 'home')).toContain('지난달 같은 기간보다 50,000원 덜 쓰는 중');
    const monthly = await linesOf(phone, 'monthly');
    expect(after(monthly, '지출')).toBe('51,000원');
    expect(after(monthly, '무지출')).toBe('27일');
  });

  it('앞날 날짜로 적은 지출은 이번 달 합계에만 들어가고 지난달 비교 · 무지출을 흔들지 않는다', async () => {
    on('2026-03-10');
    const phone = await emptyBook();
    await fill(phone, [['2026-02-05', 30_000], ['2026-03-05', 10_000], ['2026-03-28', 500_000]]);
    const home = await linesOf(phone, 'home');

    expect(after(home, '쓴 돈')).toBe('510,000원');
    expect(home).toContain('지난달 같은 기간보다 20,000원 덜 쓰는 중');
    expect(await linesOf(phone, 'share')).toContain('무지출 8일 달성');
  });

  it('이번 달에서 「다음 달」은 넘어가지 않고, 앞날이나 엉뚱한 달 링크는 이번 달을 연다', async () => {
    on('2026-03-10');
    const phone = await emptyBook();
    await fill(phone, [['2026-03-05', 10_000]]);

    for (const ym of ['2026-04', '2026-13', '어제']) {
      expect(await linesOf(phone, 'report', { ym })).toContain('3월에 10,000원 썼어요');
    }
    const report = await show(phone, 'report');
    await expect(report.press('다음 달')).rejects.toThrow('누를 것이 없다');
    await report.press('이전 달');
    await report.press('다음 달');
    expect(report.lines).toContain('3월에 10,000원 썼어요');
    report.close();
  });
});

describe('값의 끝', () => {
  it('1원과 가장 큰 금액을 함께 적어도 합계가 1원도 틀리지 않고 비율이 100%를 넘지 않는다', async () => {
    on('2026-03-10');
    const phone = await emptyBook();
    await fill(phone, [['2026-03-01', 1, '껌', 'cafe'], ['2026-03-02', 999_999_999, '집'], ['2026-03-03', 999_999_999, '집']]);
    await phone.open();
    const report = await linesOf(phone, 'report');

    expect(report).toContain('3월에 1,999,999,999원 썼어요');
    expect(report.filter((t) => /^\d+%$/.test(t))).toEqual(['100%', '0%']);
    expect(after(await linesOf(phone, 'home'), '쓴 돈')).toBe('1,999,999,999원');
  });

  it('달라진 금액이 1만 원이면 말하고, 1원이라도 모자라면 말하지 않는다', async () => {
    on('2026-03-10');
    const phone = await emptyBook();
    await fill(phone, [['2026-02-05', 20_000], ['2026-03-05', 10_001]]);
    expect(has(await linesOf(phone, 'report'), '이맘때보다')).toBe(false);

    phone.app.ledger.useLedger.getState().update(phone.records.find((t) => t.amount === 10_001)!.id, { amount: 10_000 });
    await phone.quiet();
    expect(await linesOf(phone, 'report')).toContain('식비가 지난달 이맘때보다 10,000원 줄었어요');
  });

  it('쓴 날이 4일이면 추정 절약을 말하지 않고, 5일부터 말한다', async () => {
    on('2026-03-10');
    const phone = await emptyBook();
    await fill(phone, [1, 2, 3, 4].map((d) => [`2026-02-0${d}`, 10_000] as const));
    expect(after(await linesOf(phone, 'monthly'), '추정 절약')).toBe('—');

    await spend(phone, '2026-02-05', 10_000);
    expect(after(await linesOf(phone, 'monthly'), '추정 절약')).toBe('230,000원');
  });

  it('예산을 넘긴 달에는 홈이 「넘긴 예산」으로 넘은 만큼을 보여 준다', async () => {
    on('2026-03-10');
    const phone = await emptyBook();
    await fill(phone, [['2026-03-05', 1_250_000]]);
    const home = await linesOf(phone, 'home');

    expect(after(home, '넘긴 예산')).toBe('50,000원');
    expect(home).not.toContain('남은 예산');
  });
});
