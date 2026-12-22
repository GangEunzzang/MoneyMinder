import { Phone } from '../phone';
import { savedOn } from '../server';
import {
  addCategory,
  categories,
  categoryOf,
  keywordPhone,
  myCategories,
  newPhone,
  pay,
  recordOf,
  shownAs,
} from './helpers';

describe('카테고리 — 값 경계', () => {
  it('이모지 · 따옴표 · 255자 이름이 적은 그대로 서버를 다녀온다', async () => {
    const phone = await newPhone();
    const names = ['👨‍👩‍👧‍👦 가족', '\'"\\<b>%_ 기호', '가'.repeat(255)];
    for (const name of names) await addCategory(phone, name);
    await phone.open();

    expect(myCategories(phone)).toEqual(names);
    expect((await savedOn(phone.guest()!)).categories.map((c) => c.categoryName)).toEqual(names);
    expect(phone.refused).toEqual([]);
  });

  it.failing('아주 긴 이름(256자)으로 만들어도 그 카테고리로 적은 기록이 다시 켠 뒤 「기타」로 바뀌지 않는다 (#326)', async () => {
    const phone = await newPhone();
    const long = await addCategory(phone, '가'.repeat(256));
    await phone.record({ amount: 1000, merchant: '화방', categoryId: long });
    await phone.open();

    expect(shownAs(phone, '화방')).not.toBe('기타');
  });

  it('같은 이름을 두 번 만들면 둘 다 남고, 기록은 저마다 고른 쪽에 남는다', async () => {
    const phone = await newPhone();
    const first = await addCategory(phone, '취미');
    categories(phone).add({ label: '취미', icon: 'film', tint: 'peach', tintSoft: 'peachSoft' });
    await phone.quiet();
    const second = categories(phone).categories.filter((c) => c.label === '취미')[1].id;
    await phone.record({ amount: 1000, merchant: '화방', categoryId: first });
    await phone.record({ amount: 2000, merchant: '영화관', categoryId: second });
    await phone.open();

    expect(myCategories(phone)).toEqual(['취미', '취미']);
    expect(recordOf(phone, '화방').categoryId).toBe(first);
    expect(recordOf(phone, '영화관').categoryId).toBe(second);
  });

  it('처음 있는 카테고리와 같은 이름(식비)으로 만들어도 둘이 섞이지 않는다', async () => {
    const phone = await newPhone();
    categories(phone).add({ label: '식비', icon: 'bag', tint: 'mint', tintSoft: 'mintSoft' });
    await phone.quiet();
    const mine = categories(phone).categories.at(-1)!.id;
    await phone.record({ amount: 1000, merchant: '회식', categoryId: mine });
    await phone.record({ amount: 2000, merchant: '점심', categoryId: 'food' });
    await phone.open();

    expect(recordOf(phone, '회식').categoryId).toBe(mine);
    expect(recordOf(phone, '점심').categoryId).toBe('food');
  });

  it('이름이 같은 지출 · 수입 카테고리를 연결 없이 만들어도, 올라간 뒤 기록의 수입 · 지출이 뒤바뀌지 않는다', async () => {
    const phone = new Phone();
    phone.network = 'off';
    await phone.open();
    categories(phone).add({ label: '모임', icon: 'cafe', tint: 'mint', tintSoft: 'mintSoft' });
    categories(phone).add({ label: '모임', icon: 'wallet', tint: 'mint', tintSoft: 'mintSoft', income: true });
    const [out, back] = categories(phone).categories.slice(-2).map((c) => c.id);
    await phone.record({ amount: 30_000, merchant: '회비', categoryId: out });
    await phone.record({ amount: 20_000, merchant: '정산', categoryId: back, type: 'income' });
    phone.network = 'on';
    await phone.open();
    await phone.open();

    expect(recordOf(phone, '회비')).toMatchObject({ type: 'expense', categoryId: out });
    expect(recordOf(phone, '정산')).toMatchObject({ type: 'income', categoryId: back });
    expect((await savedOn(phone.guest()!)).categories).toHaveLength(2);
  });

  it('「기타」에 적은 수입은 다시 켜도 수입이고 「기타」로 보인다', async () => {
    const phone = await newPhone();
    await phone.record({ amount: 50_000, merchant: '중고 판매', categoryId: 'etc', type: 'income' });
    await phone.record({ amount: 1000, merchant: '모름', categoryId: 'etc' });
    await phone.open();

    expect(recordOf(phone, '중고 판매')).toMatchObject({ type: 'income', categoryId: 'etc' });
    expect(recordOf(phone, '모름')).toMatchObject({ type: 'expense', categoryId: 'etc' });
  });

  it('카테고리를 서른 개 만들어도 빠짐없이 만든 순서대로 돌아온다', async () => {
    const phone = await newPhone();
    const names = Array.from({ length: 30 }, (_, i) => `분류 ${i + 1}`);
    for (const name of names) await addCategory(phone, name);
    phone.reinstall();
    await phone.open();

    expect(myCategories(phone)).toEqual(names);
  });

  describe('가게 이름', () => {
    it('같은 가게를 여러 분류로 적었으면 많이 쓴 쪽, 같은 횟수면 최근 쪽으로 분류한다', async () => {
      const phone = keywordPhone();
      await phone.open();
      await phone.record({ amount: 1000, merchant: '한빛상회', categoryId: 'food', date: '2026-01-03' });
      await phone.record({ amount: 1000, merchant: '한빛상회', categoryId: 'shopping', date: '2026-01-05' });
      await phone.record({ amount: 1000, merchant: '한빛상회', categoryId: 'living', date: '2026-01-04' });
      expect(await pay(phone, '한빛상회')).toBe('쇼핑');
      await phone.record({ amount: 1000, merchant: '한빛상회', categoryId: 'food', date: '2026-01-01' });
      await phone.record({ amount: 1000, merchant: '한빛상회', categoryId: 'food', date: '2026-01-02' });

      expect(await pay(phone, '한빛상회 2호점')).toBe('식비');
    });

    it('영문 대소문자 · 띄어쓰기 · (주) 표기가 달라도 같은 가게로 본다', async () => {
      const phone = keywordPhone();
      await phone.open();
      expect(await pay(phone, 'starbucks korea')).toBe('카페·간식');
      await phone.record({ amount: 1000, merchant: '(주) 한빛 상회', categoryId: 'shopping' });

      expect(await pay(phone, '한빛상회')).toBe('쇼핑');
    });

    it('같은 이름의 수입 기록은 지출 분류에 쓰지 않는다', async () => {
      const phone = keywordPhone();
      await phone.open();
      await phone.record({ amount: 1000, merchant: '한빛상회', categoryId: 'salary', type: 'income' });

      expect(await pay(phone, '한빛상회')).toBe('기타');
    });

    it.failing('이마트를 「생활」로 적던 사람도 편의점 이마트24 결제는 「식비」로 들어간다 (#326)', async () => {
      const phone = keywordPhone();
      await phone.open();
      await phone.record({ amount: 80_000, merchant: '이마트', categoryId: 'living' });

      expect(await pay(phone, '이마트24 역삼점')).toBe('식비');
    });

    it.failing('쿠팡이츠로 배달을 시켜 본 사람도 쿠팡 결제는 「식비」가 아니라 「쇼핑」으로 들어간다 (#326)', async () => {
      const phone = keywordPhone();
      await phone.open();
      expect(await pay(phone, '쿠팡이츠')).toBe('식비');

      expect(await pay(phone, '쿠팡')).toBe('쇼핑');
    });
  });

  it('지운 카테고리와 새 카테고리가 섞여도 기록이 엉뚱한 카테고리로 옮겨 가지 않는다', async () => {
    const phone = await newPhone();
    for (const label of ['하나', '둘', '셋']) {
      await phone.record({ amount: 1000, merchant: `${label} 가게`, categoryId: await addCategory(phone, label) });
    }
    categories(phone).remove(categoryOf(phone, '둘').id);
    await phone.quiet();
    await phone.record({ amount: 1000, merchant: '넷 가게', categoryId: await addCategory(phone, '넷') });
    phone.reinstall();
    await phone.open();

    expect(['하나', '둘', '셋', '넷'].map((label) => shownAs(phone, `${label} 가게`))).toEqual(['하나', '기타', '셋', '넷']);
  });
});
