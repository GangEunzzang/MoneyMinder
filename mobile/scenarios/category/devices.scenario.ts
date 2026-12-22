import { savedOn } from '../server';
import {
  addCategory,
  categories,
  categoryOf,
  edit,
  myCategories,
  pay,
  recordOf,
  rename,
  shownAs,
  twoPhones,
} from './helpers';

describe('카테고리 — 여러 기기 · 동시', () => {
  it('만들고 고치고 지운 것이 다른 폰에 그대로 보이고 기록의 분류도 따라온다', async () => {
    const { person, first, second } = await twoPhones();
    const hobby = await addCategory(first, '취미');
    await addCategory(first, '지울 분류');
    await first.record({ amount: 1000, merchant: '화방', categoryId: hobby });
    await second.open();
    expect(recordOf(second, '화방').categoryId).toBe(categoryOf(second, '취미').id);

    categories(first).update(hobby, { label: '그림', icon: 'film', tint: 'peach', tintSoft: 'peachSoft' });
    categories(first).remove(categoryOf(first, '지울 분류').id);
    await first.quiet();
    await second.open();

    expect(categoryOf(second, '그림')).toMatchObject({ icon: 'film', tint: 'peach', tintSoft: 'peachSoft' });
    expect(categoryOf(second, '취미')).toBeUndefined();
    expect(categoryOf(second, '지울 분류')).toBeUndefined();
    expect(recordOf(second, '화방').categoryId).toBe(categoryOf(second, '그림').id);
    expect((await savedOn(person.account!)).categories.map((c) => c.categoryName)).toEqual(['그림']);
  });

  it('카테고리를 지우면 기록은 남고 수입 · 지출이 뒤바뀌지 않으며, 그 기록을 또 고칠 수 있다', async () => {
    const { person, first, second } = await twoPhones();
    const hobby = await addCategory(first, '취미');
    const side = await addCategory(first, '부업', true);
    await first.record({ amount: 1000, merchant: '화방', categoryId: hobby });
    await first.record({ amount: 90_000, merchant: '원고료', categoryId: side, type: 'income' });
    categories(first).remove(hobby);
    categories(first).remove(side);
    await first.quiet();
    await edit(first, '화방', { amount: 1500 });
    await edit(first, '원고료', { amount: 95_000 });
    await first.open();
    await second.open();

    for (const phone of [first, second]) {
      expect(phone.merchants).toEqual(['원고료', '화방']);
      expect(recordOf(phone, '화방')).toMatchObject({ amount: 1500, type: 'expense', categoryId: 'etc' });
      expect(recordOf(phone, '원고료')).toMatchObject({ amount: 95_000, type: 'income', categoryId: 'etc' });
    }
    expect((await savedOn(person.account!)).records).toHaveLength(2);
  });

  it('다른 폰에서 지운 카테고리로 새로 적은 기록도 사라지지 않는다', async () => {
    const { person, first, second } = await twoPhones();
    await addCategory(first, '취미');
    await second.open();
    categories(first).remove(categoryOf(first, '취미').id);
    await first.quiet();
    await second.record({ amount: 1000, merchant: '화방', categoryId: categoryOf(second, '취미').id });
    await second.open();
    await first.open();

    expect(first.merchants).toEqual(['화방']);
    expect(second.merchants).toEqual(['화방']);
    expect((await savedOn(person.account!)).records).toHaveLength(1);
  });

  it('다른 폰에서 카테고리를 지운 줄 모르고 그 기록의 금액을 고쳐도 고친 값이 남는다', async () => {
    const { person, first, second } = await twoPhones();
    const hobby = await addCategory(first, '취미');
    await first.record({ amount: 1000, merchant: '화방', categoryId: hobby });
    await second.open();
    categories(first).remove(hobby);
    await first.quiet();
    await edit(second, '화방', { amount: 1500 });
    await second.open();

    expect(recordOf(second, '화방').amount).toBe(1500);
    expect((await savedOn(person.account!)).records.map((r) => r.amount)).toEqual([1500]);
  });

  it('다른 폰에서 지운 카테고리의 이름을 고쳐도 되살아나지 않고, 다시 켜면 두 폰 모두에서 사라진다', async () => {
    const { person, first, second } = await twoPhones();
    const hobby = await addCategory(first, '취미');
    await second.open();
    categories(first).remove(hobby);
    await first.quiet();
    await rename(second, '취미', '그림');
    await second.open();
    await first.open();

    expect([myCategories(first), myCategories(second)]).toEqual([[], []]);
    expect((await savedOn(person.account!)).categories).toEqual([]);
  });

  it('두 폰에서 같은 카테고리를 차례로 고치면 나중에 고친 이름이 두 폰에 보인다', async () => {
    const { first, second } = await twoPhones();
    await addCategory(first, '취미');
    await second.open();
    await rename(first, '취미', '그림');
    await rename(second, '취미', '음악');
    await first.open();
    await second.open();

    expect([myCategories(first), myCategories(second)]).toEqual([['음악'], ['음악']]);
  });

  it('두 폰에서 같은 이름을 저마다 만들면 두 폰에 똑같이 두 개가 보이고 기록이 서로 섞이지 않는다', async () => {
    const { first, second } = await twoPhones();
    await first.record({ amount: 1000, merchant: '화방', categoryId: await addCategory(first, '취미') });
    await second.record({ amount: 2000, merchant: '악기점', categoryId: await addCategory(second, '취미') });
    await first.open();
    await second.open();

    for (const phone of [first, second]) {
      expect(myCategories(phone)).toEqual(['취미', '취미']);
      expect([shownAs(phone, '화방'), shownAs(phone, '악기점')]).toEqual(['취미', '취미']);
      expect(recordOf(phone, '화방').categoryId).not.toBe(recordOf(phone, '악기점').categoryId);
    }
  });

  it('두 폰에서 같은 카테고리를 같은 순간 지워도 오류로 남지 않고 두 폰 모두에서 사라진다', async () => {
    const { person, first, second } = await twoPhones();
    await addCategory(first, '취미');
    await second.open();
    for (const phone of [first, second]) categories(phone).remove(categoryOf(phone, '취미').id);
    await Promise.all([first.quiet(), second.quiet()]);
    await Promise.all([first.open(), second.open()]);

    expect([myCategories(first), myCategories(second)]).toEqual([[], []]);
    expect([...first.refused, ...second.refused].filter((r) => r.status >= 500)).toEqual([]);
    expect((await savedOn(person.account!)).categories).toEqual([]);
  });

  it('만든 순서는 어느 폰에서 만들었든 두 폰에 똑같이 보인다', async () => {
    const { first, second } = await twoPhones();
    await addCategory(first, '하나');
    await addCategory(second, '둘');
    await addCategory(first, '셋');
    await first.open();
    await second.open();

    expect(myCategories(first)).toEqual(['하나', '둘', '셋']);
    expect(myCategories(second)).toEqual(['하나', '둘', '셋']);
  });

  it('처음 있는 카테고리의 이름은 바꾼 폰에서만 바뀌고, 그 기록은 다른 폰에 원래 이름으로 보인다', async () => {
    const { first, second } = await twoPhones();
    await rename(first, '식비', '밥값');
    await first.record({ amount: 1000, merchant: '점심' });
    await second.open();

    expect(shownAs(first, '점심')).toBe('밥값');
    expect(shownAs(second, '점심')).toBe('식비');
  });

  it('한 폰에서 가게의 분류를 정해 두면 다른 폰에서 읽은 결제도 그 분류로 들어간다', async () => {
    const { first, second } = await twoPhones();
    await first.record({ amount: 1000, merchant: '한빛상회', categoryId: await addCategory(first, '취미') });
    await second.open();

    expect(await pay(second, '한빛상회 역삼점')).toBe('취미');
  });
});
