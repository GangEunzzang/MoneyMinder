import type { Category } from '@/entities/category/model';
import { SEED_CATEGORIES } from '@/entities/category/model';

import { Person, Phone } from '../phone';
import { savedOn, signInTo } from '../server';
import {
  addCategory,
  asOwner,
  categories,
  CATEGORY_KEY,
  categoryOf,
  keywordPhone,
  ledger,
  myCategories,
  newPhone,
  pay,
  recordOf,
  rename,
  shownAs,
  signedInPhone,
} from './helpers';

const petId = (phone: Phone) => categories(phone).categories.find((c) => c.label === '반려동물')?.id ?? null;

async function livedIn(): Promise<Phone> {
  const phone = await newPhone();
  await phone.record({ amount: 4500, merchant: '예전카페' });
  await phone.record({ amount: 30_000, merchant: '예전병원', categoryId: await addCategory(phone, '반려동물') });

  return phone;
}

/** 예전 계정의 저장분이 남은 채 다른 계정으로 로그인된 폰. */
async function leftoverOf(old: Phone): Promise<{ phone: Phone; me: Person }> {
  old.close();
  const phone = new Phone();
  old.disk.forEach((value, key) => phone.disk.set(key, value));
  const me = await Person.joined();
  const { refreshToken } = (await signInTo(me.account!))!;
  phone.keychain.set('moneyminder.session.v1', JSON.stringify({ refreshToken, provider: 'kakao' }));
  await phone.open();

  return { phone, me };
}

function rewriteCategories(phone: Phone, change: (state: { categories: Category[]; server: object }) => object): void {
  const { state } = JSON.parse(phone.disk.get(CATEGORY_KEY)!) as { state: { categories: Category[]; server: object } };
  phone.disk.set(CATEGORY_KEY, JSON.stringify({ state: change(state), version: 0 }));
}

describe('카테고리 — 계정 전환 · 남은 데이터', () => {
  it('게스트로 만든 카테고리와 그 기록은 새 소셜 계정을 연결해도 이어진다', async () => {
    const phone = await livedIn();
    const person = new Person();
    await phone.login(person);
    await phone.open();

    expect(shownAs(phone, '예전병원')).toBe('반려동물');
    expect((await savedOn(person.account!)).categories.map((c) => c.categoryName)).toEqual(['반려동물']);
  });

  it('이미 가입한 계정의 기록을 고르면 폰에서 만든 카테고리는 사라지고 계정의 카테고리만 보인다', async () => {
    const person = new Person();
    await addCategory(await signedInPhone(person), '계정 분류');
    const phone = await livedIn();
    await phone.record({ amount: 1000, merchant: '내 것' });
    await phone.login(person, 'kakao', 'account');

    expect(myCategories(phone)).toEqual(['계정 분류']);
    expect((await savedOn(person.account!)).categories.map((c) => c.categoryName)).toEqual(['계정 분류']);
  });

  it('로그아웃한 폰에 다른 사람이 로그인하면 앞사람이 만들거나 고친 카테고리가 보이지 않는다', async () => {
    const [mine, other] = [new Person(), new Person()];
    const phone = await signedInPhone(mine);
    await addCategory(phone, '비밀 모임');
    await rename(phone, '식비', '밥값');
    expect(await phone.logout()).toBe(0);
    await phone.login(other);

    expect(categories(phone).categories).toEqual(SEED_CATEGORIES);
    expect((await savedOn(other.account!)).categories).toEqual([]);
    expect((await savedOn(mine.account!)).categories.map((c) => c.categoryName)).toEqual(['비밀 모임']);
  });

  it('로그아웃했다 같은 계정으로 돌아오면 내 카테고리와 그 기록이 다시 이어지고 두 벌이 되지 않는다', async () => {
    const person = new Person();
    const phone = await signedInPhone(person);
    await phone.record({ amount: 1000, merchant: '화방', categoryId: await addCategory(phone, '취미') });
    await phone.logout();
    await phone.login(person);
    await phone.open();

    expect(myCategories(phone)).toEqual(['취미']);
    expect(recordOf(phone, '화방').categoryId).toBe(categoryOf(phone, '취미').id);
    expect((await savedOn(person.account!)).categories).toHaveLength(1);
  });

  it('앞사람이 가르친 가게 분류는 로그아웃한 뒤 다음 사람의 결제에 쓰이지 않는다', async () => {
    const phone = keywordPhone();
    await phone.open();
    await phone.login(new Person());
    await phone.record({ amount: 1000, merchant: '한빛상회', categoryId: 'health' });
    expect(await pay(phone, '한빛상회 본점')).toBe('의료');
    await phone.logout();
    await phone.login(new Person());

    expect(await pay(phone, '한빛상회 본점')).toBe('기타');
  });

  it('탈퇴하고 게스트로 다시 시작하면 처음 있는 카테고리만 남는다', async () => {
    const phone = await signedInPhone(new Person());
    await addCategory(phone, '취미');
    await rename(phone, '식비', '밥값');
    await phone.withdraw();
    await phone.startOverAsGuest();

    expect(categories(phone).categories).toEqual(SEED_CATEGORIES);
    expect((await savedOn(phone.guest()!)).categories).toEqual([]);
  });

  it('앱을 지웠다 깔면 내 카테고리와 그 기록이 돌아온다', async () => {
    const phone = await livedIn();
    phone.reinstall();
    await phone.open();

    expect(myCategories(phone)).toEqual(['반려동물']);
    expect(shownAs(phone, '예전병원')).toBe('반려동물');
    expect(shownAs(phone, '예전카페')).toBe('식비');
  });

  it('처음 있는 카테고리까지 서버 사본으로 갖고 있던 옛 버전 폰도 열면 처음 카테고리가 한 벌만 보인다', async () => {
    const phone = await livedIn();
    const pet = petId(phone)!;
    phone.close();
    rewriteCategories(phone, ({ categories: list, server }) => ({
      categories: list.map((c) => (c.id === pet ? c : { ...c, id: `s9000${c.id}` })),
      server: { ...server, ...Object.fromEntries(SEED_CATEGORIES.map((c, i) => [`s9000${c.id}`, { id: 900_000 + i, code: `CCold${i}` }])) },
    }));
    await phone.open();

    expect(categories(phone).categories.map((c) => c.label)).toEqual([...SEED_CATEGORIES.map((c) => c.label), '반려동물']);
    expect(shownAs(phone, '예전카페')).toBe('식비');
    expect(shownAs(phone, '예전병원')).toBe('반려동물');
  });

  it.failing('다른 계정의 내 카테고리가 남은 폰에서, 빈 내 계정으로 적은 기록은 저장되고 로그아웃도 된다 (#310)', async () => {
    const { phone, me } = await leftoverOf(await livedIn());
    await phone.record({ amount: 12_000, merchant: '사료', categoryId: petId(phone) ?? 'etc' });
    await phone.open();

    expect((await savedOn(me.account!)).records.map((r) => r.merchant)).toEqual(['사료']);
    expect(await phone.logout()).toBe(0);
  });

  it.failing('다른 계정의 내 카테고리가 남은 폰에서 이름을 고치면 내 계정에도 그 이름으로 남는다 (#310)', async () => {
    const { phone, me } = await leftoverOf(await livedIn());
    const pet = petId(phone);
    if (pet) categories(phone).update(pet, { label: '고양이' });
    else await addCategory(phone, '반려동물').then((id) => categories(phone).update(id, { label: '고양이' }));
    await phone.quiet();

    expect((await savedOn(me.account!)).categories.map((c) => c.categoryName)).toEqual(['고양이']);
  });

  it.failing('카테고리를 서버에 올리지 않던 옛 버전에서 만든 카테고리로 적어도 그 카테고리로 남는다 (#312)', async () => {
    const phone = await livedIn();
    phone.close();
    rewriteCategories(phone, ({ categories: list }) => ({
      categories: [...list, { ...list.find((c) => c.id === 'food')!, id: 'c-old', label: '텃밭' }],
    }));
    await phone.open();
    await phone.record({ amount: 8000, merchant: '모종', categoryId: 'c-old' });
    await phone.open();
    const shown = recordOf(phone, '모종')!.categoryId;

    expect(categories(phone).categories.find((c) => c.id === shown)?.label).toBe('텃밭');
  });

  describe('다른 폰에서 지운 카테고리가 남아 있다', () => {
    async function removedElsewhere(): Promise<{ mine: Phone; me: Person }> {
      const mine = await livedIn();
      const me = new Person();
      await mine.login(me);
      await asOwner(me, 'DELETE', `/api/v1/categories/${categories(mine).server[petId(mine)!].id}`);

      return { mine, me };
    }

    it('다른 폰에서 지운 카테고리로 적은 기록은 앱을 껐다 켜면 서버에 올라간다', async () => {
      const { mine, me } = await removedElsewhere();
      await mine.record({ amount: 6000, merchant: '사료', categoryId: petId(mine)! });
      await mine.open();

      expect(mine.merchants).toEqual(['사료', '예전병원', '예전카페']);
      expect((await savedOn(me.account!)).records).toHaveLength(3);
      expect(petId(mine)).toBeNull();
    });

    it.failing('다른 폰에서 지운 카테고리로 적은 기록이 있어도 바로 로그아웃할 수 있다 (#315)', async () => {
      const { mine, me } = await removedElsewhere();
      await mine.record({ amount: 6000, merchant: '사료', categoryId: petId(mine)! });

      expect(await mine.logout()).toBe(0);
      expect((await savedOn(me.account!)).records).toHaveLength(3);
    });

    it('다른 폰에서 지운 카테고리의 기록을 고쳐도 고친 금액이 남는다', async () => {
      const { mine, me } = await removedElsewhere();
      ledger(mine).update(recordOf(mine, '예전병원').id, { amount: 33_000 });
      await mine.quiet();
      await mine.open();

      expect(recordOf(mine, '예전병원').amount).toBe(33_000);
      expect((await savedOn(me.account!)).records.find((r) => r.merchant === '예전병원')!.amount).toBe(33_000);
    });
  });
});
