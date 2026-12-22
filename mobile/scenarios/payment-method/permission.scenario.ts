import { call, savedOn } from '../server';
import { answers, broken, long, methodBody, MISSING, recordBody, recurringBody, unlike, user } from './helpers';

const PATH = '/payment-methods';

describe('결제수단 · 권한과 잘못된 요청', () => {
  it('로그인하지 않으면 결제수단을 보거나 바꿀 수 없다', async () => {
    const got = await answers({
      목록: () => call('GET', `/api/v1${PATH}`),
      하나: () => call('GET', `/api/v1${PATH}/1`),
      추가: () => call('POST', `/api/v1${PATH}`, methodBody()),
      수정: () => call('PUT', `/api/v1${PATH}/1`, methodBody()),
      삭제: () => call('DELETE', `/api/v1${PATH}/1`),
    });

    expect(unlike(got, 401)).toEqual({});
  });

  it('남의 결제수단은 목록에 없고, 번호를 알아도 보거나 고치거나 지울 수 없다', async () => {
    const [owner, stranger] = await Promise.all([user(), user()]);
    const id = await owner.make(PATH, methodBody({ captureAlias: '신한 1234' }), 'paymentMethodId');
    const before = (await savedOn(owner.account)).methods;
    const got = await answers({
      보기: () => stranger.ask('GET', `${PATH}/${id}`),
      고치기: () => stranger.ask('PUT', `${PATH}/${id}`, methodBody({ name: '훔친 카드', captureAlias: '' })),
      지우기: () => stranger.ask('DELETE', `${PATH}/${id}`),
    });

    expect(unlike(got, 403, 404)).toEqual({});
    expect((await stranger.ask('GET', PATH)).data).toEqual([]);
    expect((await savedOn(owner.account)).methods).toEqual(before);
  });

  it('없는 결제수단 번호와 이미 지운 번호는 404, 숫자가 아닌 번호는 400 이다', async () => {
    const me = await user();
    const id = await me.make(PATH, methodBody(), 'paymentMethodId');
    expect((await me.ask('DELETE', `${PATH}/${id}`)).status).toBe(200);
    const at = (each: number | string) => ({
      [`보기 ${each}`]: () => me.ask('GET', `${PATH}/${each}`),
      [`고치기 ${each}`]: () => me.ask('PUT', `${PATH}/${each}`, methodBody()),
      [`지우기 ${each}`]: () => me.ask('DELETE', `${PATH}/${each}`),
    });

    expect(unlike(await answers({ ...at(id), ...at(MISSING), ...at(0) }), 404)).toEqual({});
    expect(unlike(await answers({ ...at('abc'), ...at('1.5') }), 400)).toEqual({});
  });

  it('이름이 비거나 결제일이 달력에 없거나 카드가 아닌데 결제일이 있으면 거절하고 원래 것은 그대로다', async () => {
    const me = await user();
    const id = await me.make(PATH, methodBody({ billingDay: 14 }), 'paymentMethodId');
    const before = (await savedOn(me.account)).methods;
    const cases = {
      '이름 없음': { name: null },
      '이름 빈 칸': { name: ' ' },
      '긴 이름': { name: long(256) },
      '모르는 종류': { kind: 'COIN' },
      '종류 없음': { kind: null },
      '결제일 0': { billingDay: 0 },
      '결제일 32': { billingDay: 32 },
      '현금에 결제일': { kind: 'CASH', billingDay: 5 },
      '계좌에 결제일': { kind: 'ACCOUNT', billingDay: 5 },
      '긴 카드표시': { captureAlias: long(51) },
    };

    expect(unlike(await broken(me, 'POST', PATH, methodBody, cases), 400)).toEqual({});
    expect(unlike(await broken(me, 'PUT', `${PATH}/${id}`, methodBody, cases), 400)).toEqual({});
    expect((await savedOn(me.account)).methods).toEqual(before);
  });

  it('같은 카드 표시는 한 사람 안에서 하나뿐이고, 지우면 다시 쓸 수 있고, 다른 사람과는 겹쳐도 된다', async () => {
    const [me, other] = await Promise.all([user(), user()]);
    const alias = { captureAlias: '신한 1234' };
    const id = await me.make(PATH, methodBody(alias), 'paymentMethodId');
    const second = await me.make(PATH, methodBody({ name: '둘째' }), 'paymentMethodId');
    const taken = await answers({
      '새 카드': () => me.ask('POST', PATH, methodBody(alias)),
      '있던 카드': () => me.ask('PUT', `${PATH}/${second}`, methodBody({ captureAlias: ' 신한 1234 ' })),
    });
    expect(unlike(taken, 409)).toEqual({});
    expect((await savedOn(me.account)).methods).toHaveLength(2);

    const free = await answers({
      '다른 사람': () => other.ask('POST', PATH, methodBody(alias)),
      '제 카드 다시 저장': () => me.ask('PUT', `${PATH}/${id}`, methodBody(alias)),
      지우기: () => me.ask('DELETE', `${PATH}/${id}`),
      '지운 뒤 둘째에': () => me.ask('PUT', `${PATH}/${second}`, methodBody(alias)),
    });
    expect(unlike(free, 200)).toEqual({});
  });

  it('같은 카드 표시를 동시에 여러 번 만들어도 하나만 생기고 나머지는 409 다', async () => {
    const me = await user();
    const got = await Promise.all(Array.from({ length: 6 }, () => me.ask('POST', PATH, methodBody({ captureAlias: '국민 1' }))));

    expect(got.map((a) => a.status).sort()).toEqual([200, 409, 409, 409, 409, 409]);
    expect((await savedOn(me.account)).methods).toHaveLength(1);
  });

  it('새 기록 · 새 고정지출에 남의 결제수단이 딸려 오면 결제수단만 비우고 저장한다', async () => {
    const [owner, stranger] = await Promise.all([user(), user()]);
    const paymentMethodId = await owner.make(PATH, methodBody(), 'paymentMethodId');

    for (const id of [paymentMethodId, MISSING]) {
      const spent = await stranger.ask('POST', '/account-books', recordBody({ paymentMethodId: id }));
      const monthly = await stranger.ask('POST', '/recurrings', recurringBody({ paymentMethodId: id }));

      expect([spent.status, spent.data.paymentMethodId]).toEqual([200, null]);
      expect([monthly.status, monthly.data.paymentMethodId]).toEqual([200, null]);
    }
  });

  /** 카드 하나와 그 카드로 낸 기록 · 고정지출. */
  async function spender() {
    const me = await user();
    const paymentMethodId = await me.make(PATH, methodBody(), 'paymentMethodId');
    const accountId = await me.make('/account-books', recordBody({ paymentMethodId }), 'accountId');
    const recurringId = await me.make('/recurrings', recurringBody({ paymentMethodId }), 'recurringId');

    return { me, paymentMethodId, accountId, recurringId };
  }

  it('기록 · 고정지출을 고칠 때 남의 결제수단이 딸려 와도 그것만 비우고 고친 값은 남는다', async () => {
    const [theirs, mine] = await Promise.all([spender(), spender()]);
    const foreign = { paymentMethodId: theirs.paymentMethodId, amount: 1 };
    const got = await answers({
      기록: () => mine.me.ask('PUT', `/account-books/${mine.accountId}`, recordBody(foreign)),
      고정지출: () => mine.me.ask('PUT', `/recurrings/${mine.recurringId}`, recurringBody(foreign)),
    });
    const after = await savedOn(mine.me.account);

    expect(unlike(got, 200)).toEqual({});
    expect(after.records[0]).toMatchObject({ amount: 1, paymentMethodId: null });
    expect(after.recurrings[0]).toMatchObject({ amount: 1, paymentMethodId: null });
  });

  it('지운 카드로 냈던 기록 · 고정지출도 금액을 고칠 수 있다', async () => {
    const { me, paymentMethodId, accountId, recurringId } = await spender();
    await me.ask('DELETE', `${PATH}/${paymentMethodId}`);
    const before = await savedOn(me.account);
    const asSeen = { amount: 9900, paymentMethodId: before.records[0].paymentMethodId };
    const got = await answers({
      기록: () => me.ask('PUT', `/account-books/${accountId}`, recordBody(asSeen)),
      고정지출: () => me.ask('PUT', `/recurrings/${recurringId}`, recurringBody(asSeen)),
    });
    const after = await savedOn(me.account);

    expect(unlike(got, 200)).toEqual({});
    expect([after.records[0].amount, after.recurrings[0].amount]).toEqual([9900, 9900]);
  });
});
