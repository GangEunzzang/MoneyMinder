import { Person } from '../phone';
import { call, newAccount, savedOn, signInTo } from '../server';
import { joinedGroup, newPhone, nicknameIn } from './helpers';
import {
  answers,
  budget,
  HUGE,
  long,
  method,
  mission,
  asset,
  record,
  recurring,
  unlike,
  User,
  V1,
  worldOf,
} from './world';

describe('계정 · 값의 경계', () => {
  it.failing('새로 깐 폰에서 이미 쓰던 계정으로 로그인하면 지울 기록이 없으니 묻지 않는다 (#301)', async () => {
    const person = await Person.joined();
    const phone = await newPhone();

    expect((await phone.login(person)).kind).toBe('signedIn');
  });

  it('기록이 20건을 넘는 계정도 로그인할 때 센 건수가 맞는다', async () => {
    const person = await Person.joined();
    const { accessToken } = (await signInTo(person.account!))!;
    for (let i = 0; i < 41; i += 1) await call('POST', `${V1}/account-books`, record({ merchant: `가게${i}` }), accessToken);
    const phone = await newPhone('폰가게');

    expect(await phone.login(person, 'kakao', 'phone')).toMatchObject({ kind: 'conflict', accountRecords: 41 });
  });

  it('20자까지의 닉네임은 그대로, 더 길면 앞 20자가 그룹에 보인다', async () => {
    const phone = await newPhone();
    const group = await joinedGroup(phone);
    const { editProfile } = phone.app.app.useAppState.getState();

    for (const [typed, shown] of [[long(20), long(20)], ['나'.repeat(21), '나'.repeat(20)], ['a', 'a']]) {
      editProfile({ nickname: typed });
      await phone.quiet();
      expect(await nicknameIn(phone, group)).toBe(shown);
    }
  });

  it.failing('20자째에 이모지가 걸린 닉네임도 깨진 글자 없이 그룹에 보인다 (#333)', async () => {
    const phone = await newPhone();
    const group = await joinedGroup(phone);
    phone.app.app.useAppState.getState().editProfile({ nickname: `${long(19)}😀` });
    await phone.quiet();

    expect([long(19), `${long(19)}😀`]).toContain(await nicknameIn(phone, group));
  });

  it('아주 긴 비밀번호 · 이메일로 가입해도 서버 오류나 겹친 요청이 아니다', async () => {
    const account = await newAccount();
    const email = `a@${Array.from({ length: 5 }, () => 'b'.repeat(60)).join('.')}.test`;
    const got = await answers({
      '한글 비밀번호 90바이트': () => call('POST', `${V1}/users/signup`, { email: `p-${account.email}`, password: long(30), name: '긴' }),
      '긴 비밀번호로 로그인': () => call('POST', `${V1}/users/login`, { email: account.email, password: long(300) }),
      '긴 이메일': () => call('POST', `${V1}/users/signup`, { email, password: 'Scenario-1!', name: '긴' }),
    });

    expect(unlike(got, 200, 400, 401)).toEqual({});
  });

  it.failing('소수 금액은 말없이 잘라 저장하지 않고 400 으로 거절한다 (#307)', async () => {
    const user = await User.join();
    const got = await answers({
      기록: () => user.ask('POST', '/account-books', record({ amount: 4500.9 })),
      고정지출: () => user.ask('POST', '/recurrings', recurring({ amount: 4500.9 })),
      예산: () => user.ask('POST', '/budgets', budget({ amount: 4500.9 })),
      자산: () => user.ask('POST', '/assets', asset({ amount: 4500.9 })),
    });

    expect(unlike(got, 400)).toEqual({});
    expect((await savedOn(user.account)).records).toEqual([]);
  });

  it('담을 수 없게 큰 금액은 겹친 요청(409)이 아니라 잘못된 값(400)이다', async () => {
    const user = await User.join();
    const { groupId } = await worldOf(user);
    const got = await answers({
      기록: () => user.ask('POST', '/account-books', record({ amount: HUGE })),
      고정지출: () => user.ask('POST', '/recurrings', recurring({ amount: HUGE })),
      예산: () => user.ask('POST', '/budgets', budget({ month: '11', amount: HUGE })),
      자산: () => user.ask('POST', '/assets', asset({ amount: HUGE })),
      '그룹 예산': () => user.ask('PUT', `/share-groups/${groupId}/budgets/2026-12`, { amount: HUGE }),
      '지수로 적은 금액': () => user.raw('POST', '/account-books', JSON.stringify(record()).replace('4500', '1e400')),
    });

    expect(unlike(got, 400)).toEqual({});
  });

  it('긴 메모 · 가게 · 카드 · 고정지출 이름은 그대로 저장된다', async () => {
    const user = await User.join();
    const got = await answers({
      기록: () => user.ask('POST', '/account-books', record({ memo: long(1000), merchant: long(1000) })),
      카드: () => user.ask('POST', '/payment-methods', method({ name: long(255) })),
      고정지출: () => user.ask('POST', '/recurrings', recurring({ name: long(255) })),
    });

    expect(unlike(got, 200)).toEqual({});
  });

  it('담을 수 없게 긴 글자는 겹친 요청(409)이 아니라 잘못된 값(400)이다', async () => {
    const user = await User.join();
    const w = await worldOf(user);
    const got = await answers({
      '기록 메모': () => user.ask('POST', '/account-books', record({ memo: long(1001) })),
      '기록 가게': () => user.ask('POST', '/account-books', record({ merchant: long(1001) })),
      '고친 메모': () => user.ask('PUT', `/account-books/${w.accountId}`, record({ memo: long(1001) })),
      '카드 이름': () => user.ask('POST', '/payment-methods', method({ name: long(256) })),
      '카드 색': () => user.ask('POST', '/payment-methods', method({ color: long(21) })),
      '고정지출 이름': () => user.ask('POST', '/recurrings', recurring({ name: long(256) })),
      '미션 이름': () => user.ask('POST', '/missions', mission({ missionCode: long(31) })),
      '기기 토큰': () => user.ask('POST', '/device-tokens', { token: long(256), platform: 'IOS' }),
      '가입 이름': () => call('POST', `${V1}/users/signup`, { email: `long-${Date.now()}@scenario.test`, password: 'x', name: long(256) }),
    });

    expect(unlike(got, 400)).toEqual({});
  });

  it('꼭 맞는 길이 · 이모지 · 옛 날짜 · 큰 금액이 적은 그대로 돌아온다', async () => {
    const user = await User.join();
    const inputs = [
      record({ memo: long(255), merchant: long(255) }),
      record({ memo: '👨‍👩‍👧‍👦 가족 \'"\\<b>%_', merchant: '카페☕️\n둘째 줄' }),
      record({ transactionDate: '1999-12-31', amount: 1 }),
      record({ transactionDate: '2028-02-29', amount: 999_999_999_999 }),
    ];

    for (const input of inputs) {
      const { status, data } = await user.ask('POST', '/account-books', input);
      const { memo, merchant, transactionDate, amount } = input;
      expect(status).toBe(200);
      expect((await user.ask('GET', `/account-books/${data.accountId}`)).data).toMatchObject({ memo, merchant, transactionDate, amount });
    }
    const got = await answers({
      카드: () => user.ask('POST', '/payment-methods', method({ name: '😀'.repeat(15), color: long(20), captureAlias: long(50) })),
      고정지출: () => user.ask('POST', '/recurrings', recurring({ name: long(50), cycleDay: 31 })),
      '예산 0원': () => user.ask('POST', '/budgets', budget({ amount: 0 })),
      '자산 0원': () => user.ask('POST', '/assets', asset({ amount: 0, name: long(20) })),
      닉네임: () => user.ask('PUT', '/users/me/nickname', { nickname: long(20) }),
      '기기 토큰': () => user.ask('POST', '/device-tokens', { token: `ExponentPushToken[${process.pid}/+=]`, platform: 'IOS' }),
      '기기 토큰 지우기': () => user.ask('DELETE', `/device-tokens/${encodeURIComponent(`ExponentPushToken[${process.pid}]`)}`),
    });

    expect(unlike(got, 200)).toEqual({});
  });
});
