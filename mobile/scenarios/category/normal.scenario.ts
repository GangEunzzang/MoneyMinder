import {
  CATEGORY_ICONS,
  expenseCategories,
  findCategory,
  incomeCategories,
  SEED_CATEGORIES,
} from '@/entities/category/model';
import { CATEGORY_KEYWORDS } from '@/features/capture/model/keywords';
import { categoryShares } from '@/features/report/model/report';
import { monthKey } from '@/shared/lib/format';

import { Person } from '../phone';
import { call, savedOn, signInTo } from '../server';
import {
  addCategory,
  categories,
  CATEGORIES,
  categoryOf,
  edit,
  keywordPhone,
  keywords,
  KEYWORDS,
  ledger,
  myCategories,
  newPhone,
  pay,
  recordOf,
  refresh,
  removeCategory,
  rename,
  shownAs,
  signedInPhone,
} from './helpers';

describe('카테고리 — 기본 흐름', () => {
  describe('처음 있는 카테고리', () => {
    it('새 폰의 관리 화면에는 지출 13개 · 수입 2개가 있고 「기타」는 양쪽에 나온다', async () => {
      const { categories: list } = categories(await newPhone());

      expect(expenseCategories(list)).toHaveLength(13);
      expect(incomeCategories(list).map((c) => c.label)).toEqual(['수입', '기타']);
      expect(expenseCategories(list).map((c) => c.label)).toContain('기타');
    });

    it('처음 있는 14개로 적은 기록은 서버에 같은 이름의 카테고리로 남고, 다시 켜도 그 카테고리다', async () => {
      const phone = await newPhone();
      for (const c of SEED_CATEGORIES) {
        await phone.record({ amount: 1000, merchant: c.label, categoryId: c.id, type: c.income ? 'income' : 'expense' });
      }
      await phone.open();
      const { accessToken } = (await signInTo(phone.guest()!))!;
      const { data } = await call<{ categoryCode: string; categoryName: string }[]>('GET', CATEGORIES, undefined, accessToken);
      const nameOf = new Map(data.map((c) => [c.categoryCode, c.categoryName]));

      for (const c of SEED_CATEGORIES) {
        expect(recordOf(phone, c.label)).toMatchObject({ categoryId: c.id, type: c.income ? 'income' : 'expense' });
      }
      expect((await savedOn(phone.guest()!)).records.filter((r) => nameOf.get(r.categoryCode) !== r.merchant)).toEqual([]);
    });

    it('처음 있는 카테고리의 이름과 색을 바꾸면 이 폰에서는 다시 켜도 그대로고, 예전 기록도 새 이름으로 보인다', async () => {
      const phone = await newPhone();
      await phone.record({ amount: 1000, merchant: '점심' });
      const before = phone.requests.length;
      categories(phone).update('food', { label: '밥값', tint: 'hueGreen', tintSoft: 'hueGreenSoft' });
      await phone.quiet();
      expect(phone.requests.slice(before)).toEqual([]);
      await phone.open();

      expect(categoryOf(phone, '밥값')).toMatchObject({ id: 'food', tint: 'hueGreen', tintSoft: 'hueGreenSoft' });
      expect(shownAs(phone, '점심')).toBe('밥값');
    });
  });

  describe('만들기 · 고치기 · 지우기', () => {
    it('추가한 카테고리는 목록 끝에 차례로 붙고, 다시 켜도 순서 · 이름 · 아이콘이 그대로다', async () => {
      const phone = await newPhone();
      for (const label of ['취미', '반려동물', '경조사']) await addCategory(phone, label);
      const before = categories(phone).categories;
      await phone.open();

      expect(categories(phone).categories).toEqual(before);
      expect(before.slice(-3).map((c) => c.label)).toEqual(['취미', '반려동물', '경조사']);
      expect((await savedOn(phone.guest()!)).categories.map((c) => c.categoryName)).toEqual(['취미', '반려동물', '경조사']);
    });

    it('여러 번 고치면 마지막 이름과 아이콘이 서버에 남고, 목록의 자리는 바뀌지 않는다', async () => {
      const phone = await newPhone();
      const hobby = await addCategory(phone, '취미');
      await addCategory(phone, '경조사');
      await rename(phone, '취미', '그림');
      categories(phone).update(hobby, { label: '물감', icon: 'film' });
      await phone.quiet();
      await phone.open();

      expect(myCategories(phone)).toEqual(['물감', '경조사']);
      expect(categoryOf(phone, '물감').icon).toBe('film');
      expect((await savedOn(phone.guest()!)).categories.map((c) => c.categoryName).sort()).toEqual(['경조사', '물감']);
    });

    it('고를 수 있는 아이콘은 모두 저장했다 다시 켜도 같은 아이콘이다', async () => {
      const phone = await newPhone();
      for (const icon of CATEGORY_ICONS) categories(phone).add({ label: `아이콘 ${icon}`, icon, tint: 'mint', tintSoft: 'mintSoft' });
      await phone.quiet();
      await phone.open();

      expect(CATEGORY_ICONS.filter((icon) => categoryOf(phone, `아이콘 ${icon}`).icon !== icon)).toEqual([]);
    });

    it('색 고르기에서 고른 카테고리 색이 앱을 다시 켜도 그대로다 (#315)', async () => {
      const phone = await signedInPhone(new Person());
      categories(phone).add({ label: '취미', icon: 'book', tint: 'hueGreen', tintSoft: 'hueGreenSoft' });
      await phone.quiet();
      await phone.open();

      expect(categoryOf(phone, '취미')).toMatchObject({ tint: 'hueGreen', tintSoft: 'hueGreenSoft' });
    });

    it('수입 카테고리를 만들면 수입 쪽에만 나오고, 그걸로 적은 기록은 다시 켜도 수입이다', async () => {
      const phone = await newPhone();
      const side = await addCategory(phone, '부업', true);
      await phone.record({ amount: 90_000, merchant: '원고료', categoryId: side, type: 'income' });
      await phone.open();
      const { categories: list } = categories(phone);

      expect(incomeCategories(list).map((c) => c.label)).toEqual(['수입', '기타', '부업']);
      expect(expenseCategories(list).map((c) => c.label)).not.toContain('부업');
      expect(recordOf(phone, '원고료')).toMatchObject({ type: 'income', categoryId: side });
    });

    it('기록의 카테고리를 바꾸면 서버에도 바뀐 카테고리로 남는다', async () => {
      const phone = await newPhone();
      const hobby = await addCategory(phone, '취미');
      await phone.record({ amount: 1000, merchant: '화방' });
      await edit(phone, '화방', { categoryId: hobby });
      await phone.open();

      expect(shownAs(phone, '화방')).toBe('취미');
      const { records, categories: saved } = await savedOn(phone.guest()!);
      expect(records.map((r) => r.categoryCode)).toEqual(saved.map((c) => c.categoryCode));
    });

    it('카테고리를 지우면 그 카테고리 기록만 「기타」로 보이고 금액과 다른 기록은 그대로다', async () => {
      const phone = await newPhone();
      const hobby = await addCategory(phone, '취미');
      await phone.record({ amount: 1000, merchant: '화방', categoryId: hobby });
      await phone.record({ amount: 2000, merchant: '점심' });
      await removeCategory(phone, hobby);

      for (const _ of ['지운 직후', '다시 켠 뒤']) {
        expect(shownAs(phone, '화방')).toBe('기타');
        expect(shownAs(phone, '점심')).toBe('식비');
        expect(recordOf(phone, '화방').amount).toBe(1000);
        expect(myCategories(phone)).toEqual([]);
        await phone.open();
      }
    });

    it('카테고리를 지운 직후에도 지출 분석에 「기타」가 두 줄로 나오지 않는다 (#326)', async () => {
      const phone = await newPhone();
      const hobby = await addCategory(phone, '취미');
      await phone.record({ amount: 1000, merchant: '화방', categoryId: hobby });
      await phone.record({ amount: 2000, merchant: '모름', categoryId: 'etc' });
      await removeCategory(phone, hobby);
      const mine = phone.records.filter((t) => t.source !== 'recurring');
      const rows = categoryShares(mine, monthKey(new Date())).map(
        (row) => `${findCategory(categories(phone).categories, row.key).label} ${row.amount}`,
      );

      expect(rows).toEqual(['기타 3000']);
    });

    it('지운 이름으로 다시 만들면 새 카테고리이고, 예전 기록이 딸려 오지 않는다', async () => {
      const phone = await newPhone();
      await phone.record({ amount: 1000, merchant: '예전 화방', categoryId: await addCategory(phone, '취미') });
      await removeCategory(phone, categoryOf(phone, '취미').id);
      await phone.record({ amount: 2000, merchant: '새 화방', categoryId: await addCategory(phone, '취미') });
      await phone.open();

      expect(shownAs(phone, '예전 화방')).toBe('기타');
      expect(shownAs(phone, '새 화방')).toBe('취미');
      expect(myCategories(phone)).toEqual(['취미']);
    });

    it('최근 고른 색은 마지막에 고른 것부터 여덟 개까지 겹침 없이 남고, 다시 켜도 그대로다', async () => {
      const phone = await newPhone();
      const { rememberColor } = phone.app.app.useAppState.getState();
      for (const color of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '3']) rememberColor(color);
      await phone.open();

      expect(phone.app.app.useAppState.getState().recentColors).toEqual(['3', '9', '8', '7', '6', '5', '4', '2']);
    });
  });

  describe('가게 이름으로 자동 분류', () => {
    it('처음 가는 가게는 이름의 낱말로 분류되고, 서버에도 그 카테고리로 남는다', async () => {
      const phone = keywordPhone();
      await phone.open();
      await refresh(phone);
      const got: Record<string, string> = {};
      for (const shop of ['스타벅스 강남점', '카카오T택시', 'NETFLIX.COM', '올리브영 역삼', '쿠팡', '쿠팡이츠', '이마트24 역삼점', '이마트 성수점']) {
        got[shop] = await pay(phone, shop);
      }
      const want = {
        '스타벅스 강남점': '카페·간식',
        카카오T택시: '교통',
        'NETFLIX.COM': '구독',
        '올리브영 역삼': '미용',
        쿠팡이츠: '식비',
        쿠팡: '쇼핑',
        '이마트24 역삼점': '식비',
        '이마트 성수점': '생활',
      };
      expect(got).toEqual(want);
      await phone.open();

      for (const [shop, label] of Object.entries(want)) expect(shownAs(phone, shop)).toBe(label);
    });

    it('모르는 가게는 「기타」로 넣고 확인을 청하며, 한 번 고쳐 두면 다음 결제부터 고친 카테고리로 들어간다', async () => {
      const phone = keywordPhone();
      await phone.open();
      expect(await pay(phone, '한빛상회')).toBe('기타');
      expect(recordOf(phone, '한빛상회').needsReview).toBe(true);
      await edit(phone, '한빛상회', { categoryId: 'shopping' });

      expect(await pay(phone, '한빛상회 역삼점')).toBe('쇼핑');
      expect(recordOf(phone, '한빛상회 역삼점').needsReview).toBe(false);
    });

    it('내가 정한 분류가 낱말보다 먼저고, 내가 만든 카테고리로도 배운다', async () => {
      const phone = keywordPhone();
      await phone.open();
      const meeting = await addCategory(phone, '회의비');
      await phone.record({ amount: 5000, merchant: '스타벅스', categoryId: meeting });
      expect(await pay(phone, '스타벅스 강남점')).toBe('회의비');
      await phone.open();

      expect(await pay(phone, '스타벅스 역삼점')).toBe('회의비');
    });

    it('배운 카테고리를 지우면 그쪽으로 넣지 않고 다시 낱말로 분류한다', async () => {
      const phone = keywordPhone();
      await phone.open();
      const meeting = await addCategory(phone, '회의비');
      await phone.record({ amount: 5000, merchant: '스타벅스', categoryId: meeting });
      await removeCategory(phone, meeting);
      await phone.open();

      expect(await pay(phone, '스타벅스')).toBe('카페·간식');
    });

    it('카테고리 이름을 바꿔도 낱말 분류는 바꾼 이름의 카테고리로 계속 들어간다', async () => {
      const phone = keywordPhone();
      await phone.open();
      await refresh(phone);
      await rename(phone, '카페·간식', '커피값');

      expect(await pay(phone, '투썸플레이스')).toBe('커피값');
    });

    it('앱에 든 낱말표와 서버가 주는 낱말표가 같다', async () => {
      const phone = keywordPhone();
      await phone.open();
      await refresh(phone);
      const plain = (groups: typeof CATEGORY_KEYWORDS) =>
        groups.map(({ categoryId, labels, words }) => ({ categoryId, labels: [...labels], words: [...words].sort() }));

      expect(keywords(phone).useCategoryKeywords.getState().version).toEqual(expect.any(String));
      expect(plain(keywords(phone).currentKeywords())).toEqual(plain(CATEGORY_KEYWORDS));
    });

    it('낱말표가 그대로면 앱을 켤 때마다 다시 받지 않는다', async () => {
      const phone = keywordPhone();
      await phone.open();
      await refresh(phone);
      await phone.open();
      await refresh(phone);

      expect(phone.requests.filter((r) => r.path === `${KEYWORDS}/version`)).toHaveLength(2);
      expect(phone.requests.filter((r) => r.path === KEYWORDS)).toHaveLength(1);
    });
  });

  it('카테고리를 바꾸는 동안 기록 수와 총예산은 바뀌지 않는다', async () => {
    const phone = await newPhone();
    const hobby = await addCategory(phone, '취미');
    await phone.record({ amount: 1000, merchant: '화방', categoryId: hobby });
    await rename(phone, '취미', '그림');
    await removeCategory(phone, hobby);
    await phone.open();

    expect(phone.merchants).toEqual(['화방']);
    expect(ledger(phone).budget).toBe(1_200_000);
  });
});
