import { noticeFor } from '@/features/auth/ui/loginCopy';

import { type Fault, type Network, Person, Phone } from '../phone';
import { call, savedOn, signInTo } from '../server';
import {
  APPLE,
  broken,
  EXCHANGE,
  expectSameAsServer,
  expireSession,
  joinedGroup,
  LINK_TICKET,
  loginUntilAsked,
  LOGIN,
  ME,
  merchantsOn,
  newPhone,
  nicknameIn,
  personWith,
  REISSUE,
  withdrawTwice,
} from './helpers';
import {
  addRecord,
  brokenPlaces,
  cutFrom,
  expectSame,
  expired,
  failOne,
  HOBBY_RECORD,
  ledger,
  loggedIn,
  loseAndCut,
  loseOne,
  on,
  onPhone,
  phoneUsedOffline,
  recordDueOnPhone,
  recordId,
  RECORDS,
  TO_REVIEW,
  usedPhone,
} from './view';

describe('계정 · 끊김', () => {
  describe('첫 켜기와 첫 올리기', () => {
    it.each([
      { what: '가입', path: '/api/v1/users/signup' },
      { what: '로그인', path: LOGIN },
    ])('첫 켜기에서 게스트 $what 요청이 어떻게 실패해도 같은 계정으로 이어지고 기록은 한 건이다', async ({ path }) => {
      await Promise.all(
        (['drop', 'lostReply', 500] as const).map(async (fault) => {
          const phone = new Phone();
          phone.network = on(fault, (_, p) => p === path);
          await phone.open();
          addRecord(phone, '점심');
          await phone.quiet();
          const { email } = phone.guest()!;

          phone.network = 'on';
          await phone.open();
          expect(phone.guest()!.email).toBe(email);
          await expectSame(phone, { records: ['점심|8000|-|기본'] });
        }),
      );
    });

    it('첫 켜기부터 오프라인이던 폰에 쌓은 것은 연결된 뒤 한 벌씩 올라간다', async () => {
      const phone = await phoneUsedOffline();
      recordDueOnPhone(phone);
      await phone.quiet();
      await phone.open();
      recordDueOnPhone(phone);
      const { autos, ...want } = onPhone(phone);
      expect(autos.filter((name) => name === '월세')).toHaveLength(1);

      phone.network = 'on';
      await phone.open();
      await expectSame(phone, want);
      await phone.open();
      await expectSame(phone, want);
      expect(onPhone(phone).autos.filter((name) => name === '월세')).toHaveLength(1);
    });

    it('첫 올리기가 몇 번째 요청에서 끊겨도 다음에 켜면 한 벌씩 다 올라가 있다', async () => {
      expect(await brokenPlaces(cutFrom)).toEqual([]);
    });

    const except = (places: string[], known: string[]) => places.filter((place) => !known.includes(place));
    const [POST_RECORD, POST_CATEGORY, POST_METHOD, POST_RECURRING] = [
      `POST ${RECORDS}`,
      'POST /api/v1/categories',
      'POST /api/v1/payment-methods',
      'POST /api/v1/recurrings',
    ];

    it('첫 올리기가 응답을 잃으며 끊겨도 기록 말고는 다음에 켜면 한 벌씩 다 올라가 있다', async () => {
      expect(except(await brokenPlaces(loseAndCut), [POST_RECORD])).toEqual([]);
    });

    it('첫 올리기에서 응답 하나만 잃어도 카테고리 · 결제수단 말고는 다음에 켜면 한 벌씩 다 올라가 있다', async () => {
      expect(except(await brokenPlaces(loseOne), [POST_CATEGORY, POST_METHOD])).toEqual([]);
    });

    it('첫 올리기에서 미션 · 예산 · 가입 · 조회 하나만 500 이어도 다음에 켜면 한 벌씩 다 올라가 있다', async () => {
      expect(except(await brokenPlaces(failOne), [POST_RECORD, POST_CATEGORY, POST_METHOD, POST_RECURRING])).toEqual([]);
    });

    it.failing('응답을 잃은 뒤 다음 올리기에서 목록까지 못 받아도 결제수단 · 고정지출 · 카테고리가 두 벌 되지 않는다 (#313)', async () => {
      const phone = await phoneUsedOffline();
      const { autos: _, ...want } = onPhone(phone);
      const lists = ['/api/v1/categories', '/api/v1/payment-methods', '/api/v1/recurrings'];
      const lost = new Set<string>();
      phone.network = (method, path) => {
        if (method !== 'POST' || !lists.includes(path) || lost.has(path)) return null;
        lost.add(path);

        return 'lostReply';
      };
      await phone.open();

      const seen = new Map<string, number>();
      phone.network = (method, path) => {
        if (method !== 'GET') return null;
        seen.set(path, (seen.get(path) ?? 0) + 1);

        return lists.includes(path) && seen.get(path)! > 1 ? 500 : null;
      };
      await phone.open();
      phone.network = 'on';
      await phone.open();

      const { records: _records, ...rest } = want;
      await expectSame(phone, rest);
    });

    it.each([RECORDS, '/api/v1/payment-methods', '/api/v1/recurrings', '/api/v1/missions', '/api/v1/budgets', '/api/v1/categories'])(
      '맞추는 도중 %s 만 못 받아도 폰의 것은 그대로고 다음에 켜면 맞는다',
      async (path) => {
        await Promise.all(
          (['drop', 500] as const).map(async (fault) => {
            const phone = await usedPhone(new Phone());
            phone.network = 'off';
            addRecord(phone, '점심');
            await phone.quiet();
            const want = onPhone(phone);

            phone.network = on(fault, (method, p) => method === 'GET' && p.startsWith(path));
            await phone.open();
            expect(phone.connected).toBe(false);
            expect(onPhone(phone)).toEqual(want);

            phone.network = 'on';
            await phone.open();
            await expectSame(phone, want);
          }),
        );
      },
    );
  });

  describe('게스트가 새 소셜 계정을 연결한다', () => {
    it('서버가 끊긴 사이 적은 기록도 연결한 계정에 한 번만 올라간다', async () => {
      const phone = await newPhone('카페');
      const person = new Person();
      phone.network = 'off';
      await phone.record({ amount: 3000, merchant: '지하철' });
      phone.network = 'on';
      await phone.login(person);
      await phone.open();

      expect(phone.merchants).toEqual(['지하철', '카페']);
      expect(await merchantsOn(person.account!)).toEqual(['지하철', '카페']);
    });

    it('처음 켤 때 올리다 만 것이 있어도 연결한 계정에 두 벌 없이 마저 올라간다', async () => {
      const phone = new Phone();
      const person = new Person();
      phone.network = broken('/api/v1/payment-methods', 'lostReply', 'POST');
      await phone.open();
      await phone.record({ amount: 1000, merchant: '카페' });
      phone.network = 'on';
      await phone.login(person);
      await phone.open();

      const saved = await savedOn(person.account!);
      expect(saved.methods).toHaveLength(4);
      expect(saved.recurrings).toHaveLength(3);
      expect(phone.merchants).toEqual(['카페']);
      await expectSameAsServer(phone, person.account!);
    });

    it.failing('처음 켤 때 서버에 닿지 못한 폰도 새 소셜로 로그인하면 묻지 않고 기록이 이어진다 (#311)', async () => {
      const phone = new Phone();
      const person = new Person();
      phone.network = 'off';
      await phone.open();
      await phone.record({ amount: 1000, merchant: '카페' });
      phone.network = 'on';
      const result = await phone.login(person);

      expect(result.kind).toBe('signedIn');
      expect(phone.merchants).toEqual(['카페']);
      expect(await merchantsOn(person.account!)).toEqual(['카페']);
    });
  });

  describe('로그인이 끝까지 가지 못한다', () => {
    it('로그인 창을 닫으면 게스트도 로그아웃한 폰도 그대로다', async () => {
      const phone = await newPhone('카페');
      const guest = phone.guest();
      expect(await phone.app.auth.signInWith('kakao')).toEqual({ kind: 'cancelled' });
      await phone.open();
      expect(phone.guest()).toEqual(guest);
      expect(phone.merchants).toEqual(['카페']);

      await phone.login(new Person());
      await phone.logout();
      expect(await phone.app.auth.signInWith('kakao')).toEqual({ kind: 'cancelled' });
      await phone.open();
      expect(phone.account.kind).toBe('signedOut');
      expect(phone.guest()).toBeNull();
    });

    const beforeLinked: [string, 'kakao' | 'apple', Fault][] = [
      [LOGIN, 'kakao', 'drop'],
      [LOGIN, 'kakao', 500],
      [LINK_TICKET, 'kakao', 'drop'],
      [LINK_TICKET, 'kakao', 500],
      [LINK_TICKET, 'kakao', 'lostReply'],
      [APPLE, 'apple', 'drop'],
      [APPLE, 'apple', 500],
    ];

    it.each(beforeLinked)('%s (%s · %s) 에서 막히면 게스트 그대로이고, 다시 하면 기록이 이어진다', async (path, provider, fault) => {
      const phone = await newPhone('카페');
      const person = new Person();
      phone.network = broken(path, fault);
      expect(await phone.login(person, provider)).toMatchObject({ kind: 'failed', offline: typeof fault !== 'number' });
      expect(phone.merchants).toEqual(['카페']);
      phone.network = 'on';
      expect(await phone.login(person, provider)).toEqual({ kind: 'signedIn', link: 'LINKED' });
      await phone.open();

      expect(phone.merchants).toEqual(['카페']);
      expect(await merchantsOn(person.account!)).toEqual(['카페']);
    });

    const afterLinked: [string, 'kakao' | 'apple', Fault][] = [
      [EXCHANGE, 'kakao', 'drop'],
      [EXCHANGE, 'kakao', 500],
      [EXCHANGE, 'kakao', 'lostReply'],
      [APPLE, 'apple', 'lostReply'],
    ];

    it.each(afterLinked)('%s (%s · %s) 로 응답만 못 받아도, 다시 로그인하면 기록이 계정에 있다', async (path, provider, fault) => {
      const phone = await newPhone('카페');
      const person = new Person();
      phone.network = broken(path, fault);
      expect((await phone.login(person, provider)).kind).toBe('failed');
      expect(phone.merchants).toEqual(['카페']);
      phone.network = 'on';
      await phone.login(person, provider);
      await phone.open();

      expect(phone.account.kind).toBe('social');
      expect(phone.merchants).toEqual(['카페']);
      expect(await merchantsOn(person.account!)).toEqual(['카페']);
    });

    it.failing('계정에는 연결됐는데 응답만 못 받은 뒤 다시 로그인하면, 폰 기록을 지운다고 묻지 않는다 (#311)', async () => {
      const phone = await newPhone('카페');
      const person = new Person();
      phone.network = broken(EXCHANGE, 'drop');
      await phone.login(person);
      phone.network = 'on';

      expect((await loginUntilAsked(phone, person)).kind).toBe('signedIn');
    });

    it.failing('계정에는 연결됐는데 응답만 못 받은 뒤 앱을 껐다 켜도 기록이 화면에서 사라지지 않는다 (#311)', async () => {
      const phone = await newPhone('카페');
      const person = new Person();
      phone.network = broken(EXCHANGE, 'drop');
      await phone.login(person);
      phone.network = 'on';
      expect(phone.merchants).toEqual(['카페']);
      await phone.open();

      expect(phone.merchants).toEqual(['카페']);
    });

    it('로그아웃한 폰에서 코드 교환이 끊겨도 로그아웃한 채로 있다가 다시 로그인된다', async () => {
      const phone = await newPhone('카페');
      const person = new Person();
      await phone.login(person);
      await phone.logout();
      phone.network = broken(EXCHANGE, 'drop');
      expect((await phone.login(person)).kind).toBe('failed');
      phone.network = 'on';
      await phone.open();
      expect(phone.account.kind).toBe('signedOut');
      await phone.login(person);
      expect(phone.merchants).toEqual(['카페']);
    });

    it('계정 기록 수를 세다 끊겨도 폰 기록은 그대로고 다시 로그인할 수 있다', async () => {
      const person = await personWith('계정가게');
      const phone = await newPhone('폰가게');
      phone.network = (method, path) => (method === 'GET' && path.startsWith('/api/v1/account-books') ? 'drop' : null);
      expect((await phone.login(person)).kind).toBe('failed');
      expect(phone.merchants).toEqual(['폰가게']);
      phone.network = 'on';
      await phone.login(person);
      expect(phone.merchants).toEqual(['계정가게']);
    });

    it('로그인은 됐는데 가계부를 받다 끊기면, 다음에 켤 때 두 벌 없이 이어진다', async () => {
      const phone = await newPhone('카페');
      const person = new Person();
      phone.network = (method, path) => (method === 'GET' && !path.includes('/auth/') ? 'drop' : null);
      await phone.login(person);
      expect(phone.merchants).toEqual(['카페']);
      phone.network = 'on';
      await phone.open();

      expect(phone.account.kind).toBe('social');
      expect(phone.merchants).toEqual(['카페']);
      await expectSameAsServer(phone, person.account!);
    });

    it.each([
      ['이메일 제공에 동의하지 않아', 'moneyminder://oauth?error=OAUTH2_PROFILE_INCOMPLETE', '이메일을 받지 못했어요'],
      ['이유 없이 거절돼', 'moneyminder://oauth?error=OAUTH2_LOGIN_FAILED', '로그인하지 못했어요'],
      ['엉뚱한 주소로 돌아와', 'https://example.test/?code=stolen', '로그인하지 못했어요'],
    ])('%s 로그인이 끝나지 않으면 이유를 말해 주고 게스트 그대로다', async (_why, url, heading) => {
      const phone = await newPhone('카페');
      phone.openSocialLogin = async () => ({ type: 'success', url });

      expect(noticeFor(await phone.login(new Person()))?.heading).toBe(heading);
      expect(phone.requests.filter((r) => r.path === EXCHANGE)).toEqual([]);
      await phone.open();
      expect(phone.account.kind).toBe('guest');
      expect(phone.merchants).toEqual(['카페']);
    });

    it('폰 기록을 골랐는데 받아 둔 로그인을 버리는 요청이 끊겨도 게스트 그대로 계속 쓴다', async () => {
      const person = await personWith('계정가게');
      const phone = await newPhone('폰가게');
      phone.network = broken('/api/v1/auth/logout', 'drop');
      await phone.login(person, 'kakao', 'phone');
      await phone.record({ amount: 100, merchant: '나중가게' });
      phone.network = 'on';
      await phone.open();

      expect(phone.account.kind).toBe('guest');
      expect(await merchantsOn(phone.guest()!)).toEqual(['나중가게', '폰가게']);
      expect(await merchantsOn(person.account!)).toEqual(['계정가게']);
    });
  });

  describe('로그아웃할 때', () => {
    it('올리지 못한 기록이 있으면 로그아웃하지 않고, 연결되면 올린 뒤 로그아웃한다', async () => {
      const phone = await newPhone();
      const person = new Person();
      await phone.login(person);
      phone.network = 'off';
      await phone.record({ amount: 100, merchant: '지하철' });
      expect(await phone.logout()).toBe(1);
      expect(phone.account.kind).toBe('social');
      expect(phone.merchants).toEqual(['지하철']);

      phone.network = 'on';
      expect(await phone.logout()).toBe(0);
      expect(await merchantsOn(person.account!)).toEqual(['지하철']);
    });

    it.each<Network>(['off', broken('/api/v1/auth/logout', 500), broken('/api/v1/auth/logout', 'lostReply')])(
      '서버가 로그아웃을 처리하지 못해도 폰에서는 로그아웃되고 다시 들어올 수 있다 (%#)',
      async (network) => {
        const phone = await newPhone('카페');
        const person = new Person();
        await phone.login(person);
        phone.network = network;
        expect(await phone.logout()).toBe(0);
        phone.network = 'on';
        await phone.open();
        expect(phone.account.kind).toBe('signedOut');
        expect(phone.merchants).toEqual([]);
        await phone.login(person);
        expect(phone.merchants).toEqual(['카페']);
      },
    );

    it('오래 켜 둬 토큰이 끝난 폰에서 로그아웃해도 서버의 로그인까지 끝난다 (#333)', async () => {
      const phone = await newPhone('카페');
      await phone.login(new Person());
      const { refreshToken } = JSON.parse(phone.keychain.get('moneyminder.session.v1')!) as { refreshToken: string };
      expired(phone, REISSUE);
      expect(await phone.logout()).toBe(0);

      expect((await call('POST', REISSUE, { refreshToken })).status).toBe(401);
    });
  });

  describe('로그인이 풀린다', () => {
    it('쓰는 도중 액세스 토큰이 만료돼도 기록은 한 번만 저장된다', async () => {
      const phone = await newPhone();
      const person = new Person();
      await phone.login(person);
      let expired = true;
      phone.network = (method, path) => {
        if (!expired || method !== 'POST' || path !== '/api/v1/account-books') return null;
        expired = false;

        return 401;
      };
      await phone.record({ amount: 100, merchant: '만료' });
      expect(await merchantsOn(person.account!)).toEqual(['만료']);
      await phone.open();

      expect(phone.account.kind).toBe('social');
      expect(phone.merchants).toEqual(['만료']);
    });

    it('쓰는 도중 세션이 끝나면 적은 기록은 폰에 남고, 다시 로그인하면 올라간다', async () => {
      const phone = await newPhone();
      const person = new Person();
      await phone.login(person);
      await expireSession(phone, person);
      phone.network = (_, path) => (path === '/api/v1/account-books' ? 401 : null);
      await phone.record({ amount: 100, merchant: '끝난뒤' });
      phone.network = 'on';
      await phone.open();
      expect(phone.account.kind).toBe('expired');
      expect(phone.merchants).toEqual(['끝난뒤']);
      await phone.login(person);

      expect(phone.merchants).toEqual(['끝난뒤']);
      expect(await merchantsOn(person.account!)).toEqual(['끝난뒤']);
    });

    it.each(['drop', 500] as const)('토큰을 새로 받다 막혀도(%s) 로그인이 풀리지 않고, 그 사이 기록은 나중에 올라간다', async (fault) => {
      const phone = await newPhone('카페');
      const person = new Person();
      await phone.login(person);
      phone.network = broken(REISSUE, fault);
      await phone.open();
      expect(phone.account.kind).not.toBe('expired');
      expect(phone.merchants).toEqual(['카페']);
      await phone.record({ amount: 100, merchant: '끊긴사이' });
      phone.network = 'on';
      await phone.open();

      expect(phone.account.kind).toBe('social');
      expect(phone.merchants).toEqual(['끊긴사이', '카페']);
      expect(await merchantsOn(person.account!)).toEqual(['끊긴사이', '카페']);
    });

    it.failing('새 토큰 응답만 잃은 폰도 다음에 켤 때 로그인이 이어진다 (#311)', async () => {
      const phone = await newPhone('카페');
      const person = new Person();
      await phone.login(person);
      phone.network = broken(REISSUE, 'lostReply');
      await phone.open();
      phone.network = 'on';
      await phone.open();

      expect(phone.merchants).toEqual(['카페']);
      expect(phone.account.kind).toBe('social');
    });

    it('토큰이 끝난 순간 여러 요청이 몰려도 재발급은 한 번이고 모두 서버에 남는다', async () => {
      const { phone, account } = await loggedIn();
      const shops = ['가', '나', '다', '라', '마'];
      expired(phone, REISSUE);
      shops.forEach((shop) => addRecord(phone, shop));
      ledger(phone).update(recordId(phone, '학원'), { amount: 45_000 });
      await phone.quiet();

      expect(phone.requests.filter((r) => r.path === REISSUE)).toHaveLength(1);
      await expectSame(
        phone,
        { records: [...shops.map((shop) => `${shop}|8000|-|기본`), '학원|45000|우리카드|취미', TO_REVIEW].sort() },
        account,
      );
    });

    it('켤 때 재발급이 끊기거나 500 이어도 로그인은 이어진다', async () => {
      await Promise.all(
        (['drop', 500] as const).map(async (fault) => {
          const { phone, account } = await loggedIn();
          phone.network = on(fault, (_, path) => path === REISSUE);
          await phone.open();
          addRecord(phone, '점심');
          await phone.quiet();
          phone.network = 'on';
          await phone.open();

          expect(phone.account.kind).toBe('social');
          await expectSame(phone, { records: [HOBBY_RECORD, '점심|8000|-|기본', TO_REVIEW].sort() }, account);
        }),
      );
    });

    it.failing('켤 때 재발급 응답을 한 번 잃어도 로그인이 풀리지 않는다 (#311)', async () => {
      const { phone } = await loggedIn();
      phone.network = on('lostReply', (_, path) => path === REISSUE);
      await phone.open();
      phone.network = 'on';
      await phone.open();

      expect(phone.account.kind).toBe('social');
    });
  });

  describe('탈퇴할 때', () => {
    it.each([
      ['게스트', 'drop'],
      ['게스트', 500],
      ['소셜', 'drop'],
      ['소셜', 500],
    ] as const)('%s 탈퇴가 서버에 닿지 못하면(%s) 기록이 그대로 남고, 다시 하면 탈퇴된다', async (kind, fault) => {
      const phone = await newPhone('카페');
      const person = new Person();
      if (kind === '소셜') await phone.login(person);
      const account = person.account ?? phone.guest()!;
      phone.network = broken(ME, fault, 'DELETE');
      await expect(phone.withdraw()).rejects.toThrow();
      await phone.open();
      expect(phone.merchants).toEqual(['카페']);
      expect(await merchantsOn(account)).toEqual(['카페']);
      phone.network = 'on';
      await phone.withdraw();

      expect(phone.merchants).toEqual([]);
      expect(await signInTo(account)).toBeNull();
    });

    it('게스트 탈퇴 응답만 잃었을 때 다시 누르면 탈퇴가 끝난다', async () => {
      await withdrawTwice(await newPhone('카페'));
    });

    it.failing('소셜 탈퇴 응답만 잃었을 때 다시 누르면 탈퇴가 끝난다 (#311)', async () => {
      const phone = await newPhone('카페');
      await phone.login(new Person());
      await withdrawTwice(phone);
    });

    it('오래 켜 둬 토큰이 끝난 폰에서 탈퇴를 눌러도 탈퇴된다 (#333)', async () => {
      const phone = await newPhone('카페');
      const person = new Person();
      await phone.login(person);
      expired(phone, REISSUE);
      await phone.withdraw();

      expect(await signInTo(person.account!)).toBeNull();
      expect(phone.merchants).toEqual([]);
    });

    it('오래 켜 둔 게스트 폰에서 탈퇴를 눌러도 탈퇴된다', async () => {
      const phone = await newPhone('카페');
      const guest = phone.guest()!;
      expired(phone, LOGIN);
      await phone.withdraw();

      expect(await signInTo(guest)).toBeNull();
      expect(phone.merchants).toEqual([]);
    });
  });

  it.failing('연결이 끊긴 사이 바꾼 닉네임도 다시 연결되면 그룹에 보인다 (#318)', async () => {
    const phone = await newPhone();
    const group = await joinedGroup(phone);
    phone.network = 'off';
    phone.app.app.useAppState.getState().editProfile({ nickname: '끊긴이름' });
    await phone.quiet();
    phone.network = 'on';
    await phone.open();

    expect(await nicknameIn(phone, group)).toBe('끊긴이름');
  });
});
