import http from 'node:http';

import { call, newAccount, savedOn, send, SERVER, signInTo, type Tokens } from '../server';
import {
  answers,
  asset,
  bodyFor,
  budget,
  category,
  ENDPOINTS,
  everythingOf,
  type Fields,
  fill,
  FOOD,
  GUARDED,
  long,
  method,
  MISSING,
  mission,
  NUMBERED,
  OPEN,
  record,
  recurring,
  spoiled,
  unlike,
  User,
  V1,
  worldOf,
} from './world';

describe('계정 · 권한과 잘못된 요청', () => {
  describe('로그인하지 않은 요청', () => {
    it('소스에서 엔드포인트를 빠짐없이 읽었다', () => {
      expect(OPEN.filter((e) => !ENDPOINTS.includes(e))).toEqual([]);
      expect(ENDPOINTS.length).toBeGreaterThanOrEqual(75);
      expect(new Set(ENDPOINTS).size).toBe(ENDPOINTS.length);
    });

    it('토큰이 없으면 로그인이 필요한 모든 곳이 401 로 막는다', async () => {
      const got = await answers(
        Object.fromEntries(
          GUARDED.map((e) => {
            const [verb, path] = e.split(' ');

            return [e, () => send(verb, path.replace(/\{\w+\}/g, '1'), /^P/.test(verb) ? '{}' : null)];
          }),
        ),
      );

      expect(unlike(got, 401)).toEqual({});
    });

    it('깨진 토큰이면 로그인이 필요한 모든 곳이 401 로 막는다', async () => {
      const got = await answers(
        Object.fromEntries(
          GUARDED.map((e) => {
            const [verb, path] = e.split(' ');

            return [e, () => send(verb, path.replace(/\{\w+\}/g, '1'), /^P/.test(verb) ? '{}' : null, 'broken')];
          }),
        ),
      );

      expect(unlike(got, 401)).toEqual({});
    });

    it('손댄 토큰 · 서명 없는 토큰 · 리프레시 토큰으로는 들어가지 못한다', async () => {
      const user = await User.join();
      const [head, payload, sign] = user.tokens.accessToken.split('.');
      const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
      const claims = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Fields;
      const enter = (token: string) => () => send('GET', `${V1}/account-books`, null, token);

      const got = await answers({
        '남의 번호로 바꿈': enter(`${head}.${encode({ ...claims, sub: '1' })}.${sign}`),
        '서명 없음(none)': enter(`${encode({ alg: 'none' })}.${payload}.`),
        '서명 잘림': enter(`${head}.${payload}.${sign.slice(0, 10)}`),
        '서명 빠짐': enter(`${head}.${payload}`),
        '빈 조각': enter('..'),
        '세 조각이지만 헛것': enter('a.b.c'),
        '리프레시 토큰': enter(user.tokens.refreshToken),
      });

      expect(unlike(got, 401)).toEqual({});
    });

    it('토큰에 허용되지 않는 글자가 섞여도 서버 오류가 아니라 401 이다', async () => {
      const user = await User.join();
      const [head, payload, sign] = user.tokens.accessToken.split('.');
      const got = await answers({
        느낌표: () => send('GET', `${V1}/account-books`, null, `${head}.${payload}.!${sign.slice(1)}`),
        '앞쪽 느낌표': () => send('GET', `${V1}/account-books`, null, `!${user.tokens.accessToken}`),
        '재발급에 느낌표': () => call('POST', `${V1}/auth/reissue`, { refreshToken: `${head}.${payload}.!${sign}` }),
      });

      expect(unlike(got, 401)).toEqual({});
    });

    it('로그인 없이 되어야 하는 곳은 토큰이 없어도, 낡은 토큰이 붙어도 된다', async () => {
      const account = await newAccount();
      const tokens = (await signInTo(account))!;

      for (const token of [null, 'broken']) {
        const fresh = { email: `open-${Date.now()}-${token}@scenario.test`, password: 'Scenario-1!', name: '시나리오' };
        const reissued = await call<Tokens>('POST', `${V1}/auth/reissue`, { refreshToken: tokens.refreshToken }, token);
        tokens.refreshToken = reissued.data?.refreshToken;
        const got = await answers({
          health: () => send('GET', '/health', null, token),
          providers: () => call('GET', `${V1}/auth/providers`, null, token),
          version: () => call('GET', `${V1}/app-versions/check?platform=ios&version=1.0.0`, null, token),
          signup: () => call('POST', `${V1}/users/signup`, fresh, token),
          login: () => call('POST', `${V1}/users/login`, account, token),
          reissue: async () => reissued,
        });

        expect(unlike(got, 200)).toEqual({});
      }
    });

    it('가짜 Apple 토큰 · 없는 로그인 코드는 401, 빈 칸은 400 이다', async () => {
      const got = await answers({
        'apple 401': () => call('POST', `${V1}/auth/apple`, { identityToken: 'a.b.c', nonce: 'n' }),
        'apple 헛것 401': () => call('POST', `${V1}/auth/apple`, { identityToken: '!!', nonce: 'n' }),
        'exchange 401': () => call('POST', `${V1}/auth/exchange`, { code: 'nope', codeVerifier: 'v' }),
        'apple 400': () => call('POST', `${V1}/auth/apple`, {}),
        'exchange 400': () => call('POST', `${V1}/auth/exchange`, { code: ' ' }),
        'reissue 400': () => call('POST', `${V1}/auth/reissue`, {}),
        'login 400': () => call('POST', `${V1}/users/login`, { email: '아님', password: 'x' }),
        'version 400': () => call('GET', `${V1}/app-versions/check?platform=windows&version=1.0.0`),
        'version 헛것 400': () => call('GET', `${V1}/app-versions/check?platform=ios&version=abc`),
      });

      expect(Object.entries(got).filter(([name, status]) => !name.endsWith(String(status)))).toEqual([]);
    });

    it('서버 상태를 들여다보는 주소는 health 말고는 열려 있지 않다', async () => {
      const got = await answers(
        Object.fromEntries(['prometheus', 'info', 'env', 'heapdump', 'beans'].map((p) => [p, () => send('GET', `/actuator/${p}`)])),
      );

      expect(unlike(got, 401, 403, 404)).toEqual({});
    });
  });

  describe('소셜 로그인 시작', () => {
    const challenge = 'A'.repeat(43);
    const start = (provider: string, query: Record<string, string>) => () =>
      send('GET', `/oauth2/authorization/${provider}?${new URLSearchParams(query)}`);
    const app = { frontend_redirect_uri: 'moneyminder://oauth', code_challenge: challenge, code_challenge_method: 'S256' };

    it('앱이 보내는 모양이면 제공자 화면으로 보낸다', async () => {
      const got = await answers({ kakao: start('kakao', app), google: start('google', app), naver: start('naver', app) });

      expect(unlike(got, 302)).toEqual({});
    });

    it('허락하지 않은 주소로 돌려보내 달라거나 확인값이 없으면 제공자 화면으로 보내지 않는다', async () => {
      const { code_challenge: _, ...noChallenge } = app;
      const got = await answers({
        '돌아갈 곳 없음': start('kakao', { code_challenge: challenge, code_challenge_method: 'S256' }),
        '남의 주소': start('kakao', { ...app, frontend_redirect_uri: 'https://evil.example/oauth' }),
        '비슷한 주소': start('kakao', { ...app, frontend_redirect_uri: 'moneyminder://oauth.evil.example' }),
        '확인값 없음': start('kakao', noChallenge),
        '확인값 그대로(plain)': start('kakao', { ...app, code_challenge_method: 'plain' }),
        '짧은 확인값': start('kakao', { ...app, code_challenge: 'abc' }),
      });

      expect(Object.entries(got).filter(([, status]) => status < 400 || status >= 500)).toEqual([]);
    });

    it('시작한 적 없는 로그인이 돌아오면 서버 오류 없이 거절한다', async () => {
      const got = await answers({
        '모르는 state': () => send('GET', '/login/oauth2/code/kakao?code=x&state=nope'),
        'state 없음': () => send('GET', '/login/oauth2/code/kakao?code=x'),
      });

      expect(Object.entries(got).filter(([, status]) => status < 400 || status >= 500)).toEqual([]);
    });

    it.failing('모르는 제공자로 로그인을 시작해도 서버 오류가 아니라 거절이다 (#333)', async () => {
      const { status } = await start('facebook', app)();

      expect([400, 401, 404]).toContain(status);
    });
  });

  describe('가입 · 로그인 · 로그아웃 · 탈퇴', () => {
    it('같은 이메일로 두 번 가입하면 409 이고 처음 비밀번호가 그대로다', async () => {
      const account = await newAccount();
      const got = await answers({
        그대로: () => call('POST', `${V1}/users/signup`, { ...account, password: '딴비밀번호1!', name: '남' }),
        대문자: () => call('POST', `${V1}/users/signup`, { ...account, email: account.email.toUpperCase(), name: '남' }),
      });

      expect(unlike(got, 409)).toEqual({});
      expect(await signInTo(account)).not.toBeNull();
      expect(await signInTo({ ...account, password: '딴비밀번호1!' })).toBeNull();
    });

    it('틀린 비밀번호는 401, 없는 이메일은 404 다', async () => {
      const account = await newAccount();
      const got = await answers({
        비밀번호: () => call('POST', `${V1}/users/login`, { ...account, password: 'wrong' }),
        이메일: () => call('POST', `${V1}/users/login`, { ...account, email: 'nobody@scenario.test' }),
      });

      expect(got).toEqual({ 비밀번호: 401, 이메일: 404 });
    });

    it('탈퇴하면 액세스 · 리프레시 토큰이 모두 죽고 다시 로그인하지 못한다', async () => {
      const user = await User.join();
      await worldOf(user);
      const other = (await signInTo(user.account))!;
      expect((await user.ask('DELETE', '/users/me')).status).toBe(200);
      const got = await answers({
        조회: () => user.ask('GET', '/account-books'),
        기록: () => user.ask('POST', '/account-books', record()),
        '다시 탈퇴': () => user.ask('DELETE', '/users/me'),
        '다른 폰': () => call('GET', `${V1}/account-books`, null, other.accessToken),
        재발급: () => call('POST', `${V1}/auth/reissue`, { refreshToken: user.tokens.refreshToken }),
        '다른 폰 재발급': () => call('POST', `${V1}/auth/reissue`, { refreshToken: other.refreshToken }),
      });

      expect(unlike(got, 401)).toEqual({});
      expect(await signInTo(user.account)).toBeNull();
    });

    it('로그아웃한 폰의 리프레시 토큰은 죽고, 다른 폰은 그대로 쓴다', async () => {
      const user = await User.join();
      const other = (await signInTo(user.account))!;
      const { refreshToken } = user.tokens;
      expect((await user.ask('POST', '/auth/logout', { refreshToken })).status).toBe(200);
      expect((await user.ask('POST', '/auth/logout', { refreshToken })).status).toBe(200);
      const got = await answers({
        '로그아웃한 폰': () => call('POST', `${V1}/auth/reissue`, { refreshToken }),
        '다른 폰': () => call('POST', `${V1}/auth/reissue`, { refreshToken: other.refreshToken }),
      });

      expect(got).toEqual({ '로그아웃한 폰': 401, '다른 폰': 200 });
    });

    it('남의 리프레시 토큰을 넣고 로그아웃해도 그 사람은 로그아웃되지 않는다', async () => {
      const [owner, stranger] = await Promise.all([User.join(), User.join()]);
      const { refreshToken } = owner.tokens;
      await stranger.ask('POST', '/auth/logout', { refreshToken });

      expect((await call('POST', `${V1}/auth/reissue`, { refreshToken })).status).toBe(200);
    });

    it('바로 전 리프레시 토큰은 새 토큰을 쓰기 전까지만 되고, 그 뒤에 다시 오면 그 로그인이 끝난다 (#311)', async () => {
      const { tokens, account } = await User.join();
      const other = (await signInTo(account))!;
      const reissue = (refreshToken: string) => call<Tokens>('POST', `${V1}/auth/reissue`, { refreshToken });
      const second = (await reissue(tokens.refreshToken)).data;
      const again = (await reissue(tokens.refreshToken)).data;
      expect(again.refreshToken).toBe(second.refreshToken);
      const third = (await reissue(second.refreshToken)).data;
      const got = await answers({
        '새 액세스': () => call('GET', `${V1}/account-books`, null, third.accessToken),
        '액세스를 리프레시로': () => reissue(third.accessToken),
      });
      expect(got).toEqual({ '새 액세스': 200, '액세스를 리프레시로': 401 });

      expect((await reissue(tokens.refreshToken)).status).toBe(401);
      expect((await reissue(third.refreshToken)).status).toBe(401);
      expect((await reissue(other.refreshToken)).status).toBe(200);
    });

    it('가입할 때 이메일 모양이 아니거나 빈 칸이 있으면 400 이고 계정이 생기지 않는다', async () => {
      const { email, password } = await newAccount();
      const fresh = `bad-${email}`;
      const signup = (over: Fields) => () => call('POST', `${V1}/users/signup`, { email: fresh, password, name: '시나리오', ...over });
      const got = await answers({
        '이메일 아님': signup({ email: '아님' }),
        '이메일 빔': signup({ email: '' }),
        '비밀번호 빔': signup({ password: ' ' }),
        '비밀번호 없음': signup({ password: null }),
        '이름 빔': signup({ name: '' }),
      });

      expect(unlike(got, 400)).toEqual({});
      expect(await signInTo({ email: fresh, password })).toBeNull();
    });
  });

  describe('남의 번호와 이상한 번호', () => {
    it('번호를 받는 모든 곳에 남의 번호를 넣으면 막히고, 주인의 것은 그대로다', async () => {
      const [owner, stranger] = await Promise.all([User.join(), User.join()]);
      const [theirs, mine] = await Promise.all([worldOf(owner), worldOf(stranger)]);
      const before = await everythingOf(owner, theirs);
      const got = await answers(
        Object.fromEntries(
          NUMBERED.map((e) => {
            const [verb, path] = fill(e, theirs);

            return [e, () => stranger.ask(verb, path, bodyFor(e, mine))];
          }),
        ),
      );

      expect(NUMBERED.length).toBeGreaterThanOrEqual(40);
      expect(unlike(got, 403, 404)).toEqual({});
      expect(await everythingOf(owner, theirs)).toEqual(before);
    });

    it('없는 번호는 404 다', async () => {
      const user = await User.join();
      const mine = await worldOf(user);
      const none = Object.fromEntries(Object.keys(mine).map((key) => [key, MISSING]));
      const got = await answers(
        Object.fromEntries(
          NUMBERED.flatMap((e) =>
            [MISSING, 0, -1].map((id) => {
              const [verb, path] = fill(e, { ...none, ...Object.fromEntries(Object.keys(none).map((k) => [k, id])) });

              return [`${e} ← ${id}`, () => user.ask(verb, path, bodyFor(e, mine))];
            }),
          ),
        ),
      );

      expect(unlike(got, 404)).toEqual({});
    });

    it('숫자가 아니거나 너무 큰 번호는 400 이다', async () => {
      const user = await User.join();
      const mine = await worldOf(user);
      const got = await answers(
        Object.fromEntries(
          NUMBERED.flatMap((e) =>
            ['abc', '1.5', '99999999999999999999'].map((id) => {
              const [verb, path] = fill(e, Object.fromEntries(Object.keys(mine).map((key) => [key, id])));

              return [`${e} ← ${id}`, () => user.ask(verb, path, bodyFor(e, mine))];
            }),
          ),
        ),
      );

      expect(unlike(got, 400)).toEqual({});
    });
  });

  describe('같은 것을 두 번', () => {
    it('같은 미션 · 카드표시를 또 만들면 409 고 처음 것이 남고, 같은 예산은 한 건으로 남아 나중 금액이 된다', async () => {
      const user = await User.join();
      await user.ask('POST', '/budgets', budget());
      await user.ask('POST', '/budgets', budget({ categoryCode: FOOD }));
      await user.ask('POST', '/missions', mission());
      await user.ask('POST', '/payment-methods', method({ captureAlias: '신한카드 1234' }));
      const other = await user.make('/payment-methods', method({ name: '다른 카드' }), 'paymentMethodId');
      const budgetsAgain = await answers({
        전체: () => user.ask('POST', '/budgets', budget({ amount: 1000 })),
        카테고리: () => user.ask('POST', '/budgets', budget({ categoryCode: FOOD, amount: 2000 })),
      });
      const got = await answers({
        미션: () => user.ask('POST', '/missions', mission({ target: 9 })),
        '새 카드표시': () => user.ask('POST', '/payment-methods', method({ captureAlias: '신한카드 1234' })),
        '고친 카드표시': () => user.ask('PUT', `/payment-methods/${other}`, method({ captureAlias: ' 신한카드 1234 ' })),
      });
      const { budgets, missions, methods } = await savedOn(user.account);

      expect(unlike(budgetsAgain, 200)).toEqual({});
      expect(unlike(got, 409)).toEqual({});
      expect(budgets.map((b) => b.amount).sort()).toEqual([1000, 2000]);
      expect(missions).toHaveLength(1);
      expect(methods).toHaveLength(2);
    });

    it('지운 카드의 카드표시 · 지운 예산은 다시 만들 수 있다', async () => {
      const user = await User.join();
      const id = await user.make('/payment-methods', method({ captureAlias: '신한카드 1234' }), 'paymentMethodId');
      const budgetId = await user.make('/budgets', budget(), 'budgetId');
      await user.ask('DELETE', `/payment-methods/${id}`);
      await user.ask('DELETE', `/budgets/${budgetId}`);
      const got = await answers({
        카드: () => user.ask('POST', '/payment-methods', method({ captureAlias: '신한카드 1234' })),
        예산: () => user.ask('POST', '/budgets', budget()),
      });

      expect(unlike(got, 200)).toEqual({});
    });

    it('이미 지운 것을 또 지우면 404 다', async () => {
      const user = await User.join();
      const w = await worldOf(user);
      const paths = [
        `/account-books/${w.accountId}`,
        `/recurrings/${w.recurringId}`,
        `/budgets/${w.budgetId}`,
        `/assets/${w.assetId}`,
        `/categories/${w.categoryId}`,
        `/payment-methods/${w.paymentMethodId}`,
      ];
      const first = await answers(Object.fromEntries(paths.map((p) => [p, () => user.ask('DELETE', p)])));
      const second = await answers(Object.fromEntries(paths.map((p) => [p, () => user.ask('DELETE', p)])));

      expect(unlike(first, 200)).toEqual({});
      expect(unlike(second, 404)).toEqual({});
    });
  });

  describe('잘못된 값', () => {
    const amounts = { '금액 0': 0, '금액 음수': -1, '금액 없음': null, '금액 글자': '많이', '금액 빈 칸': '' };
    const amountCases = Object.fromEntries(Object.entries(amounts).map(([name, amount]) => [name, { amount }]));

    it('고정지출 · 예산 · 미션', async () => {
      const user = await User.join();
      const w = await worldOf(user);
      const recurringCases = {
        ...amountCases,
        '이름 빈 칸': { name: ' ' },
        '0일': { cycleDay: 0 },
        '32일': { cycleDay: 32 },
        '날짜 없음': { cycleDay: null },
        '알림 -1일': { remindBeforeDays: -1 },
        '알림 15일': { remindBeforeDays: 15 },
        '카테고리 빈 칸': { categoryCode: '' },
        '너무 큰 날': { cycleDay: 3000000000 },
      };
      const { '금액 0': _, ...budgetAmounts } = amountCases;
      const got = {
        ...(await spoiled(user, 'POST', '/recurrings', recurring, recurringCases)),
        ...Object.fromEntries(
          Object.entries(await spoiled(user, 'PUT', `/recurrings/${w.recurringId}`, recurring, recurringCases)).map(([k, v]) => [`고치기 ${k}`, v]),
        ),
        ...Object.fromEntries(
          Object.entries(
            await spoiled(user, 'POST', '/budgets', (o) => budget({ month: '11', ...o }), {
              ...budgetAmounts,
              '13월': { month: '13' },
              '0월': { month: '0' },
              '월 글자': { month: '십이' },
              '월 없음': { month: null },
              '두 자리 해': { year: '26' },
              '해 글자': { year: '올해' },
              '월 소수': { month: '1.5' },
            }),
          ).map(([k, v]) => [`예산 ${k}`, v]),
        ),
        ...(await spoiled(user, 'PUT', `/budgets/${w.budgetId}`, (o) => o, { '예산 고치기 음수': { amount: -1 }, '예산 고치기 빔': {} })),
        ...(await spoiled(user, 'POST', '/missions', (o) => mission({ missionCode: 'other', ...o }), {
          '미션 목표 0': { target: 0 },
          '미션 목표 음수': { target: -5 },
          '미션 이름 빈 칸': { missionCode: '' },
          '미션 모르는 주기': { period: 'DAY' },
          '미션 주기 없음': { period: null },
        })),
        ...(await spoiled(user, 'PUT', `/missions/${w.missionId}`, (o) => ({ target: 3, period: 'WEEK', ...o }), {
          '미션 고치기 0': { target: 0 },
          '미션 고치기 주기': { period: 'X' },
        })),
      };

      expect(unlike(got, 400)).toEqual({});
    });

    it('결제수단 · 카테고리 · 자산 · 그룹 · 닉네임 · 기기 토큰', async () => {
      const user = await User.join();
      const w = await worldOf(user);
      const { '금액 0': _, ...assetAmounts } = amountCases;
      const got = {
        ...(await spoiled(user, 'POST', '/payment-methods', method, {
          '카드 이름 빈 칸': { name: '' },
          '카드 모르는 종류': { kind: 'COIN' },
          '카드 종류 없음': { kind: null },
          '현금에 결제일': { kind: 'CASH', billingDay: 5 },
          '결제일 32': { billingDay: 32 },
          '결제일 0': { billingDay: 0 },
          '긴 카드표시': { captureAlias: long(51) },
        })),
        ...(await spoiled(user, 'POST', '/categories', category, {
          '카테고리 이름 빔': { categoryName: '' },
          '카테고리 이름 공백': { categoryName: '  ' },
          '카테고리 긴 이름': { categoryName: long(256) },
          '카테고리 모르는 종류': { categoryType: 'X' },
          '카테고리 긴 아이콘': { icon: long(31) },
        })),
        ...(await spoiled(user, 'PUT', `/categories/${w.categoryId}`, category, {
          '카테고리 수입으로 바꿈': { categoryType: 'INCOME' },
          '카테고리 고치기 긴 이름': { categoryName: long(256) },
        })),
        ...(await spoiled(user, 'POST', '/assets', asset, {
          ...assetAmounts,
          '자산 긴 이름': { name: long(21) },
          '자산 이름 빈 칸': { name: ' ' },
          '자산 모르는 종류': { kind: 'X' },
          '자산 없는 날짜': { asOf: '2026-02-30' },
        })),
        ...(await spoiled(user, 'POST', '/share-groups', (o) => o, { '그룹 이름 빔': {}, '그룹 긴 이름': { name: long(31) } })),
        ...(await spoiled(user, 'PUT', `/share-groups/${w.groupId}/budgets/2026-12`, (o) => o, {
          '그룹 예산 0': { amount: 0 },
          '그룹 예산 빔': {},
        })),
        ...(await spoiled(user, 'PUT', '/users/me/nickname', (o) => o, { '닉네임 빈 칸': { nickname: ' ' }, '긴 닉네임': { nickname: long(21) } })),
        ...(await spoiled(user, 'POST', '/device-tokens', (o) => ({ token: 't', platform: 'IOS', ...o }), {
          '기기 토큰 빔': { token: '' },
          '기기 모르는 플랫폼': { platform: 'WEB' },
        })),
        ...(await spoiled(user, 'POST', '/share-invites/acceptances', (o) => o, { '초대 빔': {}, '긴 초대': { token: long(101) } })),
        ...(await spoiled(user, 'PUT', `/account-books/${w.accountId}/share`, (o) => o, { '그룹 번호 없음': {}, '그룹 번호 글자': { groupId: 'x' } })),
        ...(await spoiled(user, 'POST', '/account-books/captures/cancel', (o) => o, { '취소 빔': {}, '취소 긴 키': { captureKey: long(101) } })),
      };

      expect(unlike(got, 400)).toEqual({});
    });

    it('조회 조건이 잘못되면 400 이다', async () => {
      const user = await User.join();
      const { groupId } = await worldOf(user);
      const paths = [
        '/account-books?cursorId=abc',
        '/account-books?startDate=2026-02-30',
        '/account-books?startDate=어제',
        '/account-books?needsReview=maybe',
        '/account-books/summaries/monthly?year=2026',
        '/account-books/summaries/monthly?year=올해&month=1',
        '/account-books/summaries/yearly',
        '/account-books/summaries/yearly?year=abc',
        '/account-books/summaries/categories?startDate=2026-12-01',
        '/account-books/summaries/categories?startDate=x&endDate=y',
        '/budgets?year=abc',
        '/surpluses?months=0',
        '/surpluses?months=13',
        '/surpluses?months=abc',
        `/share-groups/${groupId}/home`,
        `/share-groups/${groupId}/home?year=2026&month=13`,
        `/share-groups/${groupId}/records?year=1999&month=1`,
        `/share-groups/${groupId}/budgets/2026-13`,
        `/share-groups/${groupId}/budgets/abc`,
      ];
      const got = await answers(Object.fromEntries(paths.map((p) => [p, () => user.ask('GET', encodeURI(p))])));

      expect(unlike(got, 400)).toEqual({});
    });

    it('엉뚱하지만 읽을 수 있는 조회는 빈 답을 준다', async () => {
      const user = await User.join();
      await worldOf(user);
      const paths = [
        '/account-books?startDate=2026-12-31&endDate=2026-12-01',
        '/account-books?memo=%25',
        '/account-books?categoryCode=NOPE',
        '/budgets?year=2026&month=13',
        '/budgets?year=0&month=0',
        '/account-books/summaries/categories?startDate=2026-12-31&endDate=2026-12-01',
      ];
      const got = await Promise.all(paths.map(async (p) => [p, (await user.ask('GET', p)).data]));

      expect(got).toEqual(paths.map((p) => [p, []]));
      expect((await user.ask('GET', '/account-books/summaries/yearly?year=99999')).status).toBe(200);
    });

    it('깨진 JSON · 빈 본문 · 모양이 다른 본문은 어디서나 400 이다', async () => {
      const user = await User.join();
      const w = await worldOf(user);
      const noBody = /auto-record|invites$|link-ticket|reviewed|shares\/\{groupId\}/;
      const withBody = ENDPOINTS.filter((e) => /^(POST|PUT) /.test(e) && !noBody.test(e));
      const got = await answers(
        Object.fromEntries(
          withBody.flatMap((e) =>
            ['{"amount":', '', '[]', '"글"', 'null', '{"amount":{}}'].map((body) => {
              const [verb, path] = fill(e, w);

              return [`${e} ← ${body}`, () => user.raw(verb, path, body)];
            }),
          ),
        ),
      );

      expect(withBody.length).toBeGreaterThanOrEqual(28);
      expect(unlike(got, 400)).toEqual({});
    });

    it('없는 주소는 404, 안 받는 방식은 405 다', async () => {
      const user = await User.join();
      const got = await answers({
        '없는 주소 404': () => user.ask('GET', '/nope'),
        '안 받는 방식 405': () => user.ask('PATCH', '/account-books', {}),
      });

      expect(Object.entries(got).filter(([name, status]) => !name.endsWith(String(status)))).toEqual([]);
    });

    it('JSON 이 아닌 본문은 서버 오류가 아니라 415 다', async () => {
      const user = await User.join();
      const plain = await new Promise<{ status: number }>((resolve, reject) => {
        const request = http.request(
          `${SERVER}${V1}/account-books`,
          { method: 'POST', agent: false, headers: { 'Content-Type': 'text/plain', Authorization: `Bearer ${user.tokens.accessToken}` } },
          (response) => {
            response.resume();
            response.on('end', () => resolve({ status: response.statusCode ?? 0 }));
          },
        );
        request.on('error', reject);
        request.end('amount=1');
      });

      expect(plain.status).toBe(415);
    });
  });
});
