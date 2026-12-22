import { call, savedOn } from '../server';
import { answers, broken, MISSING, recurringBody, thisMonth, unlike, user } from './helpers';

const PATH = '/recurrings';

describe('고정지출 · 권한과 잘못된 요청', () => {
  it('로그인하지 않으면 고정지출을 보거나 바꾸거나 자동기록을 돌릴 수 없다', async () => {
    const got = await answers({
      목록: () => call('GET', `/api/v1${PATH}`),
      하나: () => call('GET', `/api/v1${PATH}/1`),
      추가: () => call('POST', `/api/v1${PATH}`, recurringBody()),
      수정: () => call('PUT', `/api/v1${PATH}/1`, recurringBody()),
      삭제: () => call('DELETE', `/api/v1${PATH}/1`),
      자동기록: () => call('POST', `/api/v1${PATH}/auto-record`),
    });

    expect(unlike(got, 401)).toEqual({});
  });

  it('남의 고정지출은 목록에 없고, 번호를 알아도 보거나 고치거나 지울 수 없다', async () => {
    const [owner, stranger] = await Promise.all([user(), user()]);
    const id = await owner.make(PATH, recurringBody(), 'recurringId');
    const before = (await savedOn(owner.account)).recurrings;
    const got = await answers({
      보기: () => stranger.ask('GET', `${PATH}/${id}`),
      고치기: () => stranger.ask('PUT', `${PATH}/${id}`, recurringBody({ name: '훔친 월세', amount: 1 })),
      지우기: () => stranger.ask('DELETE', `${PATH}/${id}`),
    });

    expect(unlike(got, 403, 404)).toEqual({});
    expect((await stranger.ask('GET', PATH)).data).toEqual([]);
    expect((await savedOn(owner.account)).recurrings).toEqual(before);
  });

  it('자동기록을 돌리면 내 것만 기록되고 남의 결제일이 지난 고정지출은 건드리지 않는다', async () => {
    const [me, other] = await Promise.all([user(), user()]);
    await me.make(PATH, recurringBody({ name: '내 월세', autoRecord: true }), 'recurringId');
    await other.make(PATH, recurringBody({ name: '남의 월세', autoRecord: true }), 'recurringId');
    const { data } = await me.ask<{ name: string }[]>('POST', `${PATH}/auto-record`);

    expect(data.map((r) => r.name)).toEqual(['내 월세']);
    expect((await savedOn(me.account)).autoRecords.map((r) => [r.merchant, r.transactionDate])).toEqual([['내 월세', `${thisMonth}-01`]]);
    expect((await savedOn(other.account)).autoRecords).toEqual([]);
  });

  it('남이 만든 카테고리나 없는 카테고리로는 고정지출을 만들거나 바꿀 수 없다', async () => {
    const [me, other] = await Promise.all([user(), user()]);
    const { data } = await other.ask<{ categoryCode: string }>('POST', '/categories', {
      categoryName: '강아지', categoryType: 'EXPENSE', description: '강아지', icon: 'dog', color: 'violet',
    });
    const id = await me.make(PATH, recurringBody(), 'recurringId');
    const got = await answers(
      Object.fromEntries(
        [data.categoryCode, 'NOPE'].flatMap((categoryCode) => [
          [`추가 ${categoryCode}`, () => me.ask('POST', PATH, recurringBody({ categoryCode }))],
          [`수정 ${categoryCode}`, () => me.ask('PUT', `${PATH}/${id}`, recurringBody({ categoryCode }))],
        ]),
      ),
    );

    expect(unlike(got, 403, 404)).toEqual({});
    expect((await savedOn(me.account)).recurrings).toHaveLength(1);
  });

  it('없는 고정지출 번호와 이미 지운 번호는 404, 숫자가 아닌 번호는 400 이다', async () => {
    const me = await user();
    const id = await me.make(PATH, recurringBody(), 'recurringId');
    expect((await me.ask('DELETE', `${PATH}/${id}`)).status).toBe(200);
    const at = (each: number | string) => ({
      [`보기 ${each}`]: () => me.ask('GET', `${PATH}/${each}`),
      [`고치기 ${each}`]: () => me.ask('PUT', `${PATH}/${each}`, recurringBody()),
      [`지우기 ${each}`]: () => me.ask('DELETE', `${PATH}/${each}`),
    });

    expect(unlike(await answers({ ...at(id), ...at(MISSING), ...at(0) }), 404)).toEqual({});
    expect(unlike(await answers({ ...at('abc'), ...at('1.5') }), 400)).toEqual({});
  });

  it('금액 0원 · 음수, 0일 · 32일, 빈 이름, 14일을 넘는 알림은 거절하고 원래 것은 그대로다', async () => {
    const me = await user();
    const id = await me.make(PATH, recurringBody(), 'recurringId');
    const before = (await savedOn(me.account)).recurrings;
    const cases = {
      '금액 0': { amount: 0 },
      '금액 음수': { amount: -1 },
      '금액 없음': { amount: null },
      '금액 글자': { amount: '많이' },
      '이름 빈 칸': { name: ' ' },
      '긴 이름': { name: '가'.repeat(256) },
      '0일': { cycleDay: 0 },
      '32일': { cycleDay: 32 },
      '날짜 없음': { cycleDay: null },
      '알림 -1일': { remindBeforeDays: -1 },
      '알림 15일': { remindBeforeDays: 15 },
      '카테고리 빈 칸': { categoryCode: '' },
    };

    expect(unlike(await broken(me, 'POST', PATH, recurringBody, cases), 400)).toEqual({});
    expect(unlike(await broken(me, 'PUT', `${PATH}/${id}`, recurringBody, cases), 400)).toEqual({});
    expect((await savedOn(me.account)).recurrings).toEqual(before);
  });

  it('결제일 1일 · 31일과 알림 0일 · 14일은 받아 준다', async () => {
    const me = await user();
    const got = await answers({
      첫날: () => me.ask('POST', PATH, recurringBody({ cycleDay: 1, remindBeforeDays: 0 })),
      끝날: () => me.ask('POST', PATH, recurringBody({ cycleDay: 31, remindBeforeDays: 14 })),
    });

    expect(unlike(got, 200)).toEqual({});
  });
});
