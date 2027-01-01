import { Person } from '../phone';
import { call, newAccount, savedOn, signInTo } from '../server';
import {
  foreignSms,
  methodNamed,
  only,
  opened,
  paste,
  pendings,
  shortcut,
  sms,
} from './helpers';

/** 한 사람이 로그인한 폰 두 대. */
async function twoPhones() {
  const person = await Person.joined();
  const [one, two] = [await opened(), await opened()];
  await one.login(person);
  await two.login(person);

  return { one, two, person };
}

describe('결제 자동기록 · 여러 폰', () => {
  it('같은 계정의 두 폰이 같은 문자를 받아도 한 건이고, 한쪽에서 지우면 다른 폰에 다시 와도 살아나지 않는다', async () => {
    const person = await Person.joined();
    const [one, two] = [await opened(), await opened()];
    await one.login(person);
    await two.login(person);
    const body = sms();
    await paste(one, body);
    await shortcut(two, body);
    await two.open();
    expect(two.merchants).toEqual(['스타벅스']);
    expect((await savedOn(person.account!)).records).toHaveLength(1);

    one.app.ledger.useLedger.getState().remove(only(one).id);
    await one.quiet();
    await two.open();
    await paste(two, body);
    await two.open();
    expect(two.merchants).toEqual([]);
    expect((await savedOn(person.account!)).records).toEqual([]);
  });

  it('두 폰이 같은 순간에 같은 결제 문자를 받아도 서버와 두 폰에 한 건이다', async () => {
    const { one, two, person } = await twoPhones();
    const body = sms();
    await Promise.all([paste(one, body), shortcut(two, body)]);
    await Promise.all([one.open(), two.open()]);

    expect([one.merchants, two.merchants]).toEqual([['스타벅스'], ['스타벅스']]);
    expect((await savedOn(person.account!)).records).toHaveLength(1);
  });

  it('두 폰이 승인과 취소를 모두 받으면 어느 폰에도 기록이 남지 않는다', async () => {
    const { one, two, person } = await twoPhones();
    for (const body of [sms(), sms({ what: '승인취소', ago: 1 })]) {
      await paste(one, body);
      await shortcut(two, body);
    }
    await Promise.all([one.open(), two.open()]);

    expect([one.merchants, two.merchants]).toEqual([[], []]);
    expect([pendings(one), pendings(two)]).toEqual([[], []]);
    expect((await savedOn(person.account!)).records).toEqual([]);
  });

  it('한 폰에서 받은 결제의 취소 문자를 다른 폰이 받아도 그 기록을 지운다', async () => {
    const { one, two, person } = await twoPhones();
    await paste(one, sms());
    await two.open();
    await paste(two, sms({ what: '승인취소', ago: 1 }));
    await one.open();

    expect(one.merchants).toEqual([]);
    expect((await savedOn(person.account!)).records).toEqual([]);
  });

  it('한 폰에서 확인한 기록은 다른 폰의 확인함에서도 빠진다', async () => {
    const { one, two } = await twoPhones();
    await paste(one, sms({ shop: '큐브릿지' }));
    await two.open();
    expect(only(two).needsReview).toBe(true);
    two.app.ingest.confirmReview(only(two).id, only(two).captureKey);
    await two.quiet();
    await one.open();

    expect(only(one).needsReview).toBe(false);
  });

  it('한 폰에서 연결한 카드는 다른 폰이 받은 결제에도 붙는다', async () => {
    const { one, two } = await twoPhones();
    one.app.ingest.linkCard('삼성 5678', methodNamed(one, '국민카드').id);
    await one.quiet();
    await two.open();
    await paste(two, sms({ card: '삼성카드(5678)' }));

    expect(only(two).paymentMethodId).toBe(methodNamed(two, '국민카드').id);
  });

  it('두 폰의 확인함에 같은 해외 결제가 있어 양쪽에서 원화를 넣어도 한 건이다', async () => {
    const { one, two, person } = await twoPhones();
    const body = foreignSms();
    await paste(one, body);
    await paste(two, body);
    one.app.ingest.acceptPending(pendings(one)[0], 58_000);
    await one.quiet();
    two.app.ingest.acceptPending(pendings(two)[0], 58_000);
    await two.quiet();
    await Promise.all([one.open(), two.open()]);

    expect([only(one).amount, only(two).amount]).toEqual([58_000, 58_000]);
    expect((await savedOn(person.account!)).records).toHaveLength(1);
  });

  it('같은 자동기록이 동시에 들어와도 한 건이다', async () => {
    const account = await newAccount();
    const { accessToken } = (await signInTo(account))!;
    const add = () =>
      call(
        'POST',
        '/api/v1/account-books',
        { amount: 4500, categoryCode: 'DC006', transactionDate: '2026-12-01', memo: '', merchant: '카페', captureKey: 'k-1', source: 'NOTIFICATION' },
        accessToken,
      );
    const got = await Promise.all(Array.from({ length: 10 }, add));

    expect(got.map((a) => a.status).filter((s) => s !== 200 && s !== 409)).toEqual([]);
    expect((await savedOn(account)).records).toHaveLength(1);
    expect((await add()).status).toBe(200);
    expect((await savedOn(account)).records).toHaveLength(1);
  });
});
