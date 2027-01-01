import { call, savedOn, send } from '../server';
import { answers, FOOD, record, unlike, User } from './helpers';

const BOOKS = '/account-books';
const MISSING = 999_999_999;
const long = (n: number) => '가'.repeat(n);

/** 본문 하나에서 칸 하나씩만 망가뜨려 보낸다. */
const broken = (
  user: User,
  verb: string,
  path: string,
  valid: (over: Record<string, unknown>) => Record<string, unknown>,
  cases: Record<string, Record<string, unknown>>,
) => answers(Object.fromEntries(Object.entries(cases).map(([name, over]) => [name, () => user.ask(verb, path, valid(over))])));

const everyWay = (id: number | string): [string, string, unknown?][] => [
  ['GET', `${BOOKS}/${id}`],
  ['PUT', `${BOOKS}/${id}`, record({ merchant: '훔친 가게' })],
  ['PUT', `${BOOKS}/${id}/reviewed`],
  ['DELETE', `${BOOKS}/${id}`],
];

const whole: [string, string, unknown?][] = [
  ['GET', BOOKS],
  ['POST', BOOKS, record()],
  ['GET', `${BOOKS}/summaries/monthly?year=2026&month=12`],
  ['GET', `${BOOKS}/summaries/yearly?year=2026`],
  ['GET', `${BOOKS}/summaries/categories?startDate=2026-12-01&endDate=2026-12-31`],
];

describe('로그인하지 않은 요청', () => {
  it('토큰이 없거나 깨졌으면 기록을 보고 적고 고치고 지우는 모든 길이 401 이다', async () => {
    const user = await User.join();
    const id = await user.write();
    const got: Record<string, number> = {};
    for (const token of [null, 'broken']) {
      for (const [verb, path, body] of [...whole, ...everyWay(id)]) {
        got[`${token} ${verb} ${path}`] = (await call(verb, `/api/v1${path}`, body, token)).status;
      }
    }

    expect(unlike(got, 401)).toEqual({});
    expect((await savedOn(user.account)).records).toHaveLength(1);
  });
});

describe('남의 기록', () => {
  it('남의 기록 번호로는 보지도 고치지도 확인하지도 지우지도 못하고, 주인의 기록은 그대로다', async () => {
    const [owner, stranger] = await Promise.all([User.join(), User.join()]);
    const id = await owner.write({ source: 'SHORTCUT', needsReview: true });
    const before = await savedOn(owner.account);
    const got = await answers(
      Object.fromEntries(everyWay(id).map(([verb, path, body]) => [`${verb} ${path}`, () => stranger.ask(verb, path, body)])),
    );

    expect(unlike(got, 403, 404)).toEqual({});
    expect((await savedOn(owner.account)).records).toEqual(before.records);
  });

  it('목록 · 검색 · 합계에는 같은 날 같은 분류로 적은 남의 기록이 섞이지 않는다', async () => {
    const [me, other] = await Promise.all([User.join(), User.join()]);
    const mine = await me.write({ amount: 1000, memo: '점심' });
    const theirs = await other.write({ amount: 70_000, memo: '점심' });
    const ids = async (query: string) => (await me.ask<{ accountId: number }[]>('GET', `${BOOKS}${query}`)).data.map((r) => r.accountId);

    for (const query of ['', `?cursorId=${theirs + 1}`, `?categoryCode=${FOOD}`, `?memo=${encodeURIComponent('점심')}`, '?startDate=2026-12-01']) {
      expect([query, await ids(query)]).toEqual([query, [mine]]);
    }
    expect((await me.ask('GET', `${BOOKS}/summaries/monthly?year=2026&month=12`)).data.monthTotalExpense).toBe(1000);
    expect((await me.ask('GET', `${BOOKS}/summaries/yearly?year=2026`)).data.yearTotalExpense).toBe(1000);
    const { data } = await me.ask<{ totalSpentAmount: number }[]>('GET', `${BOOKS}/summaries/categories?startDate=2026-12-01&endDate=2026-12-31`);
    expect(data.map((c) => c.totalSpentAmount)).toEqual([1000]);
  });

  it('본문에 남의 회원 번호 · 기록 번호 · 자동기록 표시를 끼워 넣어도 내 것으로, 직접 적은 기록으로 저장된다', async () => {
    const [owner, stranger] = await Promise.all([User.join(), User.join()]);
    const id = await owner.write();
    const made = await stranger.ask('POST', BOOKS, record({ userId: 1, accountId: id, autoRecorded: true, isDeleted: true, merchant: '끼워넣기' }));

    expect(made.status).toBe(200);
    expect(made.data.accountId).not.toBe(id);
    expect(made.data).toMatchObject({ autoRecorded: false, source: 'MANUAL' });
    expect((await savedOn(stranger.account)).records.map((r) => r.merchant)).toEqual(['끼워넣기']);
    expect((await savedOn(owner.account)).records.map((r) => r.merchant)).toEqual(['카페']);
  });
});

describe('없는 기록과 잘못된 요청', () => {
  it('없는 번호와 이미 지운 기록은 보고 고치고 확인하고 지우는 모든 길이 404 다', async () => {
    const user = await User.join();
    const gone = await user.write();
    await user.ask('DELETE', `${BOOKS}/${gone}`);
    const got = await answers(
      Object.fromEntries(
        [gone, MISSING, 0, -1].flatMap((id) => everyWay(id).map(([verb, path, body]) => [`${verb} ${path}`, () => user.ask(verb, path, body)])),
      ),
    );

    expect(unlike(got, 404)).toEqual({});
    expect((await savedOn(user.account)).records).toEqual([]);
  });

  it('숫자가 아니거나 담을 수 없게 큰 기록 번호는 400 이다', async () => {
    const user = await User.join();
    const got = await answers(
      Object.fromEntries(
        ['abc', '1.5', '99999999999999999999'].flatMap((id) =>
          everyWay(id).map(([verb, path, body]) => [`${verb} ${path}`, () => user.ask(verb, path, body)]),
        ),
      ),
    );

    expect(unlike(got, 400)).toEqual({});
  });

  const amounts = { '금액 0': 0, '금액 음수': -1, '금액 없음': null, '금액 글자': '많이', '금액 빈 칸': '' };
  const amountCases = Object.fromEntries(Object.entries(amounts).map(([name, amount]) => [name, { amount }]));

  it('기록', async () => {
    const user = await User.join();
    const cases = {
      ...amountCases,
      '없는 날짜': { transactionDate: '2026-02-30' },
      '13월': { transactionDate: '2026-13-01' },
      '날짜 글자': { transactionDate: '어제' },
      '날짜 없음': { transactionDate: null },
      '카테고리 없음': { categoryCode: null },
      '모르는 출처': { source: 'HACK' },
      '고정지출 출처 흉내': { source: 'RECURRING' },
      '긴 자동기록 키': { captureKey: long(101) },
      '카드 번호 글자': { paymentMethodId: 'abc' },
      '없는 시각': { occurredAt: '2026-12-01T25:00:00' },
    };
    const accountId = await user.write();

    expect(unlike(await broken(user, 'POST', '/account-books', record, cases), 400)).toEqual({});
    const { '모르는 출처': _, '고정지출 출처 흉내': __, '긴 자동기록 키': ___, '없는 시각': ____, ...editable } = cases;
    expect(
      unlike(await broken(user, 'PUT', `/account-books/${accountId}`, record, { ...editable, '메모 null': { memo: null } }), 400),
    ).toEqual({});
    expect((await savedOn(user.account)).records).toEqual([expect.objectContaining({ amount: 4500 })]);
  });

  it('달력에 없는 해 · 달의 합계를 물어도 서버 오류가 아니라 400 이다', async () => {
    const user = await User.join();
    const got = await answers({
      '13월': () => user.ask('GET', '/account-books/summaries/monthly?year=2026&month=13'),
      '0월': () => user.ask('GET', '/account-books/summaries/monthly?year=2026&month=0'),
      '아주 먼 해': () => user.ask('GET', '/account-books/summaries/monthly?year=2000000000&month=1'),
    });

    expect(unlike(got, 400)).toEqual({});
  });

  it('가게와 메모를 비워 두거나 아예 보내지 않아도 기록이 저장된다', async () => {
    const user = await User.join();
    const { memo: _memo, merchant: _merchant, ...bare } = record();
    const got = await answers({
      '칸이 없음': () => user.ask('POST', BOOKS, bare),
      null: () => user.ask('POST', BOOKS, record({ memo: null, merchant: null })),
      '빈 글자': () => user.ask('POST', BOOKS, record({ memo: '', merchant: '' })),
    });

    expect(unlike(got, 200)).toEqual({});
    expect((await savedOn(user.account)).records).toHaveLength(3);
  });

  it('본문이 깨졌거나 비어 있으면 적기와 고치기가 400 이고 기록은 그대로다', async () => {
    const user = await User.join();
    const id = await user.write();
    const got: Record<string, number> = {};
    for (const [verb, path] of [['POST', BOOKS], ['PUT', `${BOOKS}/${id}`]]) {
      for (const body of ['{"amount":', '', '[]', 'null']) {
        got[`${verb} ${body}`] = (await send(verb, `/api/v1${path}`, body, user.tokens.accessToken)).status;
      }
    }

    expect(unlike(got, 400)).toEqual({});
    expect((await savedOn(user.account)).records.map((r) => r.amount)).toEqual([4500]);
  });
});
