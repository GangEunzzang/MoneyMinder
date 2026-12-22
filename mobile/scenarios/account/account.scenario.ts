import { Person, Phone } from '../phone';
import { call, savedOn, signInTo } from '../server';
import {
  APP,
  APPLE,
  broken,
  signups,
  asOwner,
  book,
  CAPTURE,
  CATEGORIES,
  diskOf,
  expectSameAsServer,
  expireSession,
  furnish,
  LEDGER,
  ledger,
  LEGACY_GUEST,
  type LedgerState,
  livedIn,
  loginUntilAsked,
  merchantsOn,
  methodId,
  METHODS,
  MISSIONS,
  mixedUp,
  newPhone,
  PENDING,
  personWith,
  petId,
  RECURRING,
  recordOf,
  rewrite,
  signedInAs,
  takeOverExpired,
  writeOnServer,
} from './helpers';
import { User, V1, worldOf } from './world';

describe('계정 · 바뀌는 계정', () => {
  describe('이미 가입한 소셜 계정으로 로그인한다', () => {
    it('계정 기록을 고르면 계정 것만 보이고 폰 기록은 계정에 섞이지 않는다', async () => {
      const person = await personWith('계정가게');
      const phone = await newPhone('폰가게');
      await furnish(phone, '폰');
      const result = await phone.login(person);

      expect(result).toMatchObject({ kind: 'conflict' });
      for (let round = 0; round < 2; round += 1) {
        expect(phone.merchants).toEqual(['계정가게']);
        expect(book(phone).customCategories).toEqual([]);
        await expectSameAsServer(phone, person.account!);
        await phone.open();
      }
      expect(phone.account.kind).toBe('social');
    });

    it('폰 기록을 고르면 게스트로 남고, 껐다 켜도 폰 기록이 그대로이며 계정은 바뀌지 않는다', async () => {
      const person = await personWith('계정가게');
      const phone = await newPhone('폰가게');
      await furnish(phone, '폰');
      const before = book(phone);
      await phone.login(person, 'kakao', 'phone');
      expect(book(phone)).toEqual(before);
      await phone.open();
      expect(book(phone)).toEqual(before);
      await phone.record({ amount: 500, merchant: '나중가게' });

      expect(phone.account.kind).toBe('guest');
      expect(await merchantsOn(phone.guest()!)).toEqual(['나중가게', '폰가게', '폰책방']);
      expect(await merchantsOn(person.account!)).toEqual(['계정가게']);
    });

    it('폰 기록을 골랐다가 마음을 바꿔 다시 로그인하면 계정 기록을 쓸 수 있다', async () => {
      const person = await personWith('계정가게');
      const phone = await newPhone('폰가게');
      await phone.login(person, 'kakao', 'phone');
      await phone.login(person, 'kakao', 'account');

      expect(phone.merchants).toEqual(['계정가게']);
      expect(await merchantsOn(person.account!)).toEqual(['계정가게']);
    });

    it('고르기 전에 앱이 꺼지면 아무것도 바뀌지 않은 게스트로 다시 켜진다', async () => {
      const person = await personWith('계정가게');
      const phone = await newPhone('폰가게');
      const guest = phone.guest();
      expect((await loginUntilAsked(phone, person)).kind).toBe('conflict');
      await phone.open();

      expect(phone.account.kind).toBe('guest');
      expect(phone.guest()).toEqual(guest);
      expect(phone.merchants).toEqual(['폰가게']);
      expect(await merchantsOn(person.account!)).toEqual(['계정가게']);
    });

    it('비어 있는 계정이면 먼저 물어보고, 취소하면 폰 기록이 남는다', async () => {
      const person = await Person.joined();
      const phone = await newPhone('폰가게');

      expect(await phone.login(person, 'kakao', 'phone')).toMatchObject({ kind: 'conflict', accountRecords: 0 });
      await phone.open();
      expect(phone.merchants).toEqual(['폰가게']);
    });

    it('비어 있는 계정으로 들어가면 빈 가계부로 시작하고 그 뒤 기록은 계정에 남는다', async () => {
      const person = await Person.joined();
      const phone = await newPhone('폰가게');
      await phone.login(person);
      expect(phone.merchants).toEqual([]);
      await phone.record({ amount: 500, merchant: '새가게' });
      await phone.open();

      expect(phone.merchants).toEqual(['새가게']);
      expect(await merchantsOn(person.account!)).toEqual(['새가게']);
      await expectSameAsServer(phone, person.account!);
    });

    it('폰에 기록이 하나도 없으면 묻지 않고 들어가고, 쓰던 빈 게스트 계정은 서버에서 지워진다', async () => {
      const person = await personWith('계정가게');
      const phone = await newPhone();
      phone.app.recurring.useRecurring.getState().items.forEach((r) => phone.app.recurring.useRecurring.getState().remove(r.id));
      phone.records.forEach((t) => ledger(phone).remove(t.id));
      await phone.quiet();
      const guest = phone.guest()!;

      expect((await phone.login(person)).kind).toBe('signedIn');
      expect(phone.merchants).toEqual(['계정가게']);
      expect(await signInTo(guest)).toBeNull();
    });

    it('연결 표가 만료된 뒤 로그인을 마치면 먼저 물어보고, 폰 기록을 고르면 그대로 남는다', async () => {
      const phone = await newPhone('카페');
      const open = phone.openSocialLogin.bind(phone);
      phone.openSocialLogin = (url) => open(url.replace(/&link_ticket=[^&]*/, ''));

      expect((await phone.login(new Person(), 'kakao', 'phone')).kind).toBe('conflict');
      await phone.open();
      expect(phone.account.kind).toBe('guest');
      expect(phone.merchants).toEqual(['카페']);
      expect(await merchantsOn(phone.guest()!)).toEqual(['카페']);
    });
  });

  describe('로그아웃한 뒤', () => {
    it.each(['새로 가입하는', '이미 기록이 있는'])('%s 다른 사람이 로그인하면 앞사람 것이 섞이지 않는다', async (who) => {
      const joined = who === '이미 기록이 있는';
      const phone = await newPhone();
      const mine = new Person();
      const other = joined ? await personWith('남의가게') : new Person();
      await furnish(phone, '나');
      await phone.login(mine);
      await phone.logout();
      await phone.login(other);
      await phone.record({ amount: 700, merchant: '뒷사람' });
      await phone.open();

      const merchants = joined ? ['남의가게', '뒷사람'] : ['뒷사람'];
      expect(phone.merchants).toEqual(merchants);
      expect(book(phone)).toMatchObject({ budget: 1_200_000, customCategories: [], missions: ['no-spend|4'] });
      expect(book(phone).methods).not.toContain('나카드');
      await expectSameAsServer(phone, other.account!);
      expect(await merchantsOn(mine.account!)).toEqual(['나책방']);
    });

    it.failing('다른 사람이 로그인하면 앞사람 닉네임이 보이지 않는다 (#310)', async () => {
      const phone = await newPhone();
      await phone.login(new Person());
      phone.app.app.useAppState.getState().editProfile({ nickname: '앞사람', email: 'mine@example.test' });
      await phone.quiet();
      await phone.logout();
      await phone.login(new Person());

      expect(phone.app.app.useAppState.getState()).not.toMatchObject({ nickname: '앞사람' });
      expect(phone.app.app.useAppState.getState()).not.toMatchObject({ email: 'mine@example.test' });
    });

    it('게스트로 새로 시작하면 빈 가계부이고, 그 기록은 계정에 들어가지 않는다', async () => {
      const phone = await newPhone();
      const person = new Person();
      await furnish(phone, '나');
      await phone.login(person);
      await phone.logout();
      await phone.startOverAsGuest();
      await phone.record({ amount: 700, merchant: '게스트가게' });
      await phone.open();

      expect(phone.account.kind).toBe('guest');
      expect(phone.merchants).toEqual(['게스트가게']);
      expect(book(phone)).toMatchObject({ budget: 1_200_000, customCategories: [] });
      await expectSameAsServer(phone, phone.guest()!);
      expect(await merchantsOn(person.account!)).toEqual(['나책방']);

      expect((await phone.login(person)).kind).toBe('conflict');
      expect(phone.merchants).toEqual(['나책방']);
    });

    it('두 사람이 한 폰을 번갈아 써도 각자의 기록만 보인다', async () => {
      const phone = await newPhone();
      const people = { 가: new Person(), 나: new Person() };
      const wrote: Record<string, string[]> = { 가: [], 나: [] };

      for (const name of ['가', '나', '가', '나', '가', '나'] as const) {
        await phone.login(people[name]);
        expect(phone.merchants).toEqual(wrote[name]);
        const merchant = `${name}${wrote[name].length}`;
        await phone.record({ amount: 100, merchant });
        wrote[name].push(merchant);
        expect(await phone.logout()).toBe(0);
      }

      for (const name of ['가', '나'] as const) {
        const saved = await savedOn(people[name].account!);
        expect(saved.records.map((r) => r.merchant).sort()).toEqual(wrote[name]);
        expect(saved.methods).toHaveLength(4);
        expect(saved.recurrings).toHaveLength(3);
      }
      expect(phone.refused).toEqual([]);
    });

    it('로그아웃해도 처음 안내를 다시 보이지 않고 테마 · 알림 설정이 남는다', async () => {
      const phone = await newPhone('카페');
      const app = phone.app.app.useAppState.getState();
      app.complete();
      app.setScheme('dark');
      app.setNotify('weekly', true);
      await phone.login(new Person());
      await phone.logout();
      await phone.open();

      expect(phone.app.app.useAppState.getState()).toMatchObject({ onboarded: true, scheme: 'dark', notify: { weekly: true } });
    });
  });

  describe('탈퇴', () => {
    it('탈퇴하고 앱을 끄지 않은 채 적은 기록도 다음에 켰을 때 남아 있다', async () => {
      const phone = await newPhone('카페');
      await phone.login(new Person());
      await phone.withdraw();
      await phone.settled();
      await phone.record({ amount: 100, merchant: '새가게' });
      await phone.open();

      expect(phone.merchants).toEqual(['새가게']);
      expect(await merchantsOn(phone.guest()!)).toEqual(['새가게']);
    });

    it.each(['kakao', 'apple'] as const)('%s 로 탈퇴한 사람이 같은 소셜로 다시 가입하면 옛 기록 없이 새로 시작한다', async (provider) => {
      const phone = await newPhone();
      const person = new Person();
      await furnish(phone, '나');
      await phone.login(person, provider);
      const old = person.account!;
      await phone.withdraw();
      expect(await signInTo(old)).toBeNull();
      await phone.open();
      expect(phone.account.kind).toBe('guest');
      expect(phone.merchants).toEqual([]);
      expect(await phone.login(person, provider)).toEqual({ kind: 'signedIn', link: 'LINKED' });
      await phone.record({ amount: 100, merchant: '재가입' });
      await phone.open();

      expect(phone.account.kind).toBe('social');
      expect(phone.merchants).toEqual(['재가입']);
      await expectSameAsServer(phone, person.account!);
    });

    it('탈퇴한 이메일로 다시 가입하면 빈 계정으로 시작한다', async () => {
      const user = await User.join();
      await worldOf(user);
      await user.ask('DELETE', '/users/me');
      const again = await call('POST', `${V1}/users/signup`, { ...user.account, name: '다시' });
      const { records, methods, recurrings, missions, budgets, categories } = await savedOn(user.account);

      expect(again.status).toBe(200);
      expect({ records, methods, recurrings, missions, budgets, categories }).toEqual({
        records: [],
        methods: [],
        recurrings: [],
        missions: [],
        budgets: [],
        categories: [],
      });
    });

    it('탈퇴하면 닉네임 · 이메일 · 소개가 폰에서 지워지고 처음 안내부터 시작한다', async () => {
      const phone = await newPhone('옛단골');
      await phone.login(new Person());
      const app = phone.app.app.useAppState.getState();
      app.complete();
      app.editProfile({ nickname: '떠나는이', email: 'leaving@example.test', bio: '떠나는 소개' });
      await phone.quiet();
      await phone.withdraw();
      await phone.open();

      expect(phone.app.app.useAppState.getState()).toMatchObject({ onboarded: false, nickname: '머니', email: '', bio: '' });
      expect([...phone.disk.values()].filter((v) => /떠나는|leaving@|옛단골/.test(v))).toEqual([]);
    });

    it('탈퇴한 폰에 다른 사람이 로그인하면 그 사람 것만 보인다', async () => {
      const phone = await newPhone();
      await furnish(phone, '나');
      await phone.login(new Person());
      await phone.withdraw();
      await phone.settled();
      const other = await personWith('남의가게');
      await phone.login(other);

      expect(phone.merchants).toEqual(['남의가게']);
      expect(book(phone).customCategories).toEqual([]);
      await expectSameAsServer(phone, other.account!);
    });
  });

  describe('로그인이 풀린다', () => {
    it('다시 로그인하면 기록이 돌아오고, 풀린 사이 폰에만 있던 기록도 한 번만 올라간다', async () => {
      const phone = await newPhone('카페');
      const person = new Person();
      await phone.login(person);
      await expireSession(phone, person);
      const before = signups(phone);
      await phone.open();
      expect(phone.account).toEqual({ kind: 'expired', provider: 'kakao' });
      expect(phone.merchants).toEqual(['카페']);
      await phone.record({ amount: 100, merchant: '풀린사이' });
      await phone.open();
      expect(signups(phone)).toBe(before);
      expect((await phone.login(person)).kind).toBe('signedIn');
      await phone.open();

      expect(phone.merchants).toEqual(['카페', '풀린사이']);
      expect(await merchantsOn(person.account!)).toEqual(['카페', '풀린사이']);
      await expectSameAsServer(phone, person.account!);
    });

    it.failing('풀린 폰에 새로 가입하는 다른 사람이 로그인해도 앞사람 것이 섞이지 않는다 (#310)', async () => {
      await takeOverExpired(new Person(), []);
    });

    it.failing('풀린 폰에 이미 기록이 있는 다른 사람이 로그인해도 앞사람 것이 섞이지 않는다 (#310)', async () => {
      await takeOverExpired(await personWith('남의가게'), ['남의가게']);
    });
  });

  describe('제공자를 바꿔 로그인한다', () => {
    it('이메일이 다른 소셜 계정이면 별개의 가계부이고, 처음 것으로 돌아오면 그대로다', async () => {
      const phone = await newPhone('카카오기록');
      const kakao = new Person();
      const google = new Person();
      await phone.login(kakao, 'kakao');
      await phone.logout();
      await phone.login(google, 'google');
      expect(phone.merchants).toEqual([]);
      await phone.record({ amount: 100, merchant: '구글기록' });
      await phone.logout();
      await phone.login(kakao, 'kakao');

      expect(phone.account).toMatchObject({ kind: 'social', provider: 'kakao' });
      expect(phone.merchants).toEqual(['카카오기록']);
      expect(await merchantsOn(google.account!)).toEqual(['구글기록']);
    });

    it.each(['google', 'apple'] as const)('같은 이메일로 이미 가입해 %s 로그인이 거절돼도 폰 기록은 그대로다', async (provider) => {
      const phone = await newPhone('카페');
      phone.network = broken(APPLE, 409);
      phone.openSocialLogin = async () => ({
        type: 'success',
        url: 'moneyminder://oauth?error=EMAIL_REGISTERED_WITH_OTHER_LOGIN',
      });

      expect(await phone.login(new Person(), provider)).toEqual({
        kind: 'failed',
        reason: 'EMAIL_REGISTERED_WITH_OTHER_LOGIN',
        offline: false,
      });
      await phone.record({ amount: 100, merchant: '거절뒤' });
      await phone.open();
      expect(phone.account.kind).toBe('guest');
      expect(await merchantsOn(phone.guest()!)).toEqual(['거절뒤', '카페']);
    });
  });

  describe('폰에 남은 예전 데이터', () => {
    it('다른 계정의 번호가 남은 폰으로 내 계정을 열면 내 기록만 보이고 예전 계정의 기록은 그대로다', async () => {
      const { phone, me, before } = await mixedUp();

      expect(phone.connected).toBe(true);
      expect(phone.merchants).toEqual(['내기록']);
      expect((await savedOn(me.account!)).records.map((r) => r.merchant)).toEqual(['내기록']);
      expect((await savedOn(before.guest()!)).records).toHaveLength(2);
    });

    it('다른 계정의 번호가 남은 폰도 로그아웃할 수 있고, 다시 로그인하면 적은 기록이 그대로 있다', async () => {
      const { phone, me } = await mixedUp();
      await phone.record({ amount: 5000, merchant: '새카페', paymentMethodId: methodId(phone, '신한체크') });

      expect(await phone.logout()).toBe(0);
      await phone.login(me);
      expect(phone.merchants).toEqual(['내기록', '새카페']);
    });

    it('앱을 지웠다 깔면 게스트의 기록 · 내 카테고리 · 예산이 돌아온다', async () => {
      const phone = await livedIn();
      phone.reinstall();
      await phone.open();

      expect(phone.account.kind).toBe('guest');
      expect(phone.merchants).toEqual(['예전병원', '예전카페']);
      expect(recordOf(phone, '예전병원')!.categoryId).toBe(petId(phone));
      expect(recordOf(phone, '예전카페')!.paymentMethodId).toBe(methodId(phone, '신한체크'));
      expect(ledger(phone).budget).toBe(800_000);
      expect(phone.refused).toEqual([]);
    });

    it('로그인한 채 앱을 지웠다 깔면 로그인이 이어지고 기록이 돌아온다', async () => {
      const phone = await livedIn();
      await phone.login(new Person());
      phone.reinstall();
      await phone.open();

      expect(phone.account).toMatchObject({ kind: 'social', provider: 'kakao' });
      expect(phone.merchants).toEqual(['예전병원', '예전카페']);
    });

    it.failing('게스트 폰의 백업을 새 폰에 되살려 키체인이 비어도 기록이 화면에 남는다 (#311)', async () => {
      const phone = diskOf(await livedIn());
      await phone.open();

      expect(phone.merchants).toEqual(['예전병원', '예전카페']);
    });

    it('로그인한 폰의 백업을 새 폰에 되살려 키체인이 비어도 다시 로그인하면 기록이 두 벌 없이 돌아온다', async () => {
      const old = await livedIn();
      const me = new Person();
      await old.login(me);
      const phone = diskOf(old);
      await phone.open();
      await phone.login(me);

      expect(phone.account.kind).toBe('social');
      expect(phone.merchants).toEqual(['예전병원', '예전카페']);
      expect((await savedOn(me.account!)).records).toHaveLength(2);
    });

    it.failing('서버에서 회원이 사라진 게스트의 폰에 남은 기록은 다시 가입된 계정으로 올라간다 (#311)', async () => {
      const phone = await livedIn();
      const { accessToken } = (await signInTo(phone.guest()!))!;
      phone.close();
      await call('DELETE', '/api/v1/users/me', undefined, accessToken);
      await phone.open();

      expect(phone.connected).toBe(true);
      expect(phone.merchants).toEqual(['예전병원', '예전카페']);
      expect((await savedOn(phone.guest()!)).records).toHaveLength(2);
    });

    it('서버에서 소셜 회원이 사라지면 게스트로 내려가지 않고 폰의 기록을 남긴 채 다시 로그인하라고 한다', async () => {
      const phone = await livedIn();
      const me = new Person();
      await phone.login(me);
      phone.close();
      await asOwner(me, 'DELETE', '/api/v1/users/me');
      await phone.open();

      expect(phone.account.kind).toBe('expired');
      expect(phone.merchants).toEqual(['예전병원', '예전카페']);
    });

    it('일반 저장소에 있던 옛 게스트 열쇠로 같은 계정에 들어가고, 열쇠를 키체인으로 옮긴다', async () => {
      const phone = await livedIn();
      const guest = phone.guest()!;
      phone.close();
      phone.keychain.clear();
      phone.disk.set(LEGACY_GUEST, JSON.stringify({ state: guest, version: 0 }));
      await phone.open();

      expect(phone.merchants).toEqual(['예전병원', '예전카페']);
      expect(phone.guest()).toEqual(guest);
      expect(phone.disk.has(LEGACY_GUEST)).toBe(false);
    });

    it('저장분에 나중에 생긴 칸이 빠져 있어도 켜지고, 적고, 지울 수 있다', async () => {
      const phone = await livedIn();
      phone.close();
      rewrite<LedgerState>(phone, LEDGER, ({ transactions }) => ({ transactions }), 2);
      rewrite<{ active: unknown }>(phone, MISSIONS, ({ active }) => ({ active }));
      rewrite(phone, CAPTURE, () => ({ enabled: true }));
      rewrite(phone, APP, () => ({ onboarded: true }));
      await phone.open();
      await phone.record({ amount: 1000, merchant: '새기록' });
      ledger(phone).remove(recordOf(phone, '예전카페')!.id);
      phone.app.capture.useCapture.getState().markSeen('k');
      await phone.quiet();

      expect(phone.connected).toBe(true);
      expect(phone.merchants).toEqual(['새기록', '예전병원']);
      expect((await savedOn(phone.guest()!)).records).toHaveLength(2);
    });

    it.each([
      ['기록', LEDGER],
      ['결제수단', METHODS],
      ['고정지출', RECURRING],
      ['미션', MISSIONS],
      ['카테고리', CATEGORIES],
      ['자동 기록', CAPTURE],
      ['앱 설정', APP],
    ])('%s 저장분이 깨져도 앱이 켜지고 서버의 기록을 되찾으며 로그아웃할 수 있다', async (_name, key) => {
      const phone = await livedIn();
      await phone.login(new Person());
      phone.close();
      phone.disk.set(key, '{"state":{"tran');
      await phone.open();

      expect(phone.app.app.useAppState.getState().hydrated).toBe(true);
      expect(ledger(phone).hydrated).toBe(true);
      expect(phone.connected).toBe(true);
      expect(phone.merchants).toEqual(['예전병원', '예전카페']);
      expect(methodId(phone, '신한체크')).toBe(recordOf(phone, '예전카페')!.paymentMethodId);
      expect(recordOf(phone, '예전병원')!.categoryId).toBe(petId(phone));
      expect(await phone.logout()).toBe(0);
    });

    it.failing('올리다 만 표시가 깨져도 서버와 이어지고 로그아웃할 수 있다 (#312)', async () => {
      const phone = await livedIn();
      await phone.login(new Person());
      phone.close();
      phone.disk.set(PENDING, '{"state":{"me');
      await phone.open();

      expect(phone.connected).toBe(true);
      expect(await phone.logout()).toBe(0);
    });

    it.failing('옛 게스트 열쇠 저장분이 깨져 있어도 새 게스트로 시작한다 (#312)', async () => {
      const phone = new Phone();
      phone.disk.set(LEGACY_GUEST, '{"state":{"ema');
      await phone.open();

      expect(phone.connected).toBe(true);
    });

    it.failing('올리다 만 표시가 남은 채 다른 계정으로 바뀌어도 그 계정의 기록과 결제수단이 바로 보인다 (#310)', async () => {
      const old = new Phone();
      old.network = (method, path) => (method === 'POST' && path === '/api/v1/recurrings' ? 'drop' : null);
      await old.open();
      await old.record({ amount: 4500, merchant: '예전카페', paymentMethodId: methodId(old, '신한체크') });
      expect(old.disk.has(PENDING)).toBe(true);

      const phone = diskOf(old);
      const me = await Person.joined();
      await writeOnServer(me, '내기록');
      await asOwner(me, 'POST', '/api/v1/payment-methods', { name: '내카드', kind: 'CARD', color: 'violet', billingDay: 1, captureAlias: null });
      await signedInAs(phone, me);
      await phone.open();
      const saved = await savedOn(me.account!);

      expect(phone.merchants).toEqual(['내기록']);
      expect(saved.records.map((r) => r.merchant)).toEqual(['내기록']);
      expect(phone.disk.has(PENDING)).toBe(false);
      expect(phone.methods.map((m) => m.name)).toContain('내카드');
    });
  });
});
