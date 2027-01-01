import { type Fault, Phone } from '../phone';
import { savedOn } from '../server';
import {
  addCategory,
  beforeReply,
  categories,
  CATEGORIES,
  categoryOf,
  type Change,
  duringSync,
  expectSame,
  KEYWORD_KEY,
  keywordPhone,
  keywords,
  KEYWORDS,
  myCategories,
  newPhone,
  pay,
  refresh,
  shownAs,
  survives,
  usedPhone,
} from './helpers';

const add = (phone: Phone, label: string) =>
  categories(phone).add({ label, icon: 'film', tint: 'violet', tintSoft: 'violetSoft' });

const ADD: Change = { act: (p) => add(p, '반려동물'), look: 'categories', want: ['반려동물', '취미'], adds: true };
const EDIT: Change = {
  act: (p) => categories(p).update(categoryOf(p, '취미').id, { label: '배움' }),
  look: 'categories',
  want: ['배움'],
};
const REMOVE: Change = { act: (p) => categories(p).remove(categoryOf(p, '취미').id), look: 'categories', want: [] };

describe('카테고리 — 끊김 · 거절', () => {
  it.each<{ what: string; how: string; change: Change; faults: NonNullable<Fault>[] }>([
    { what: '카테고리 수정', how: '응답 유실 · 404 · 403', change: EDIT, faults: ['lostReply', 404, 403] },
    { what: '카테고리 삭제', how: '응답 유실 · 404 · 403', change: REMOVE, faults: ['lostReply', 404, 403] },
  ])('$what: $how 뒤에 껐다 켜도 폰과 서버가 같다', ({ change, faults }) => survives(change, faults));

  it('연결이 끊긴 사이 추가한 카테고리는 서버에도 올라간다 (#312)', () => survives(ADD, ['drop', 500, 404, 403]));
  it('카테고리를 추가하다 응답을 잃어도 두 개가 되지 않는다 (#313)', () => survives(ADD, ['lostReply']));
  it('연결이 끊긴 사이 고친 카테고리는 껐다 켜도 고친 이름이다 (#312)', () => survives(EDIT, ['drop', 500]));
  it('연결이 끊긴 사이 지운 카테고리는 되살아나지 않는다 (#312)', () => survives(REMOVE, ['drop', 500]));

  it('추가한 카테고리를 답이 오기 전에 고치면 고친 이름으로 남는다 (#312)', () =>
    beforeReply(`POST ${CATEGORIES}`, (p) => add(p, '반려동물'), (p) => categories(p).update(categoryOf(p, '반려동물').id, { label: '강아지' }), {
      categories: ['강아지', '취미'],
    }));

  it('추가한 카테고리를 답이 오기 전에 지우면 되살아나지 않는다 (#312)', () =>
    beforeReply(`POST ${CATEGORIES}`, (p) => add(p, '반려동물'), (p) => categories(p).remove(categoryOf(p, '반려동물').id), {
      categories: ['취미'],
    }));

  it('추가하자마자 지운 카테고리는 추가의 응답을 잃어도 되살아나지 않는다 (#313)', async () => {
    const phone = await usedPhone(new Phone());
    phone.network = (method) => (method === 'GET' ? null : 'lostReply');
    add(phone, '반려동물');
    categories(phone).remove(categoryOf(phone, '반려동물').id);
    await phone.quiet();
    phone.network = 'on';
    await phone.open();

    await expectSame(phone, { categories: ['취미'] });
  });

  it('맞추는 도중 추가한 카테고리는 화면에서 사라지지 않는다 (#312)', () =>
    duringSync(`GET ${CATEGORIES}`, (p) => add(p, '반려동물'), { categories: ['반려동물', '취미'] }));

  it('맞추는 도중 고친 카테고리는 화면에서 옛 이름으로 돌아가지 않는다 (#312)', () =>
    duringSync(`GET ${CATEGORIES}`, EDIT.act, { categories: ['배움'] }));

  it('맞추는 도중 지운 카테고리는 화면에 되살아나지 않는다 (#312)', () =>
    duringSync(`GET ${CATEGORIES}`, REMOVE.act, { categories: [] }));

  it('처음부터 연결이 없던 폰에서 만들고 고치고 지운 카테고리는 연결되면 마지막 모습으로 한 벌만 올라간다', async () => {
    const phone = new Phone();
    phone.network = 'off';
    await phone.open();
    const hobby = await addCategory(phone, '취미');
    await addCategory(phone, '지울 분류');
    await addCategory(phone, '반려동물');
    categories(phone).update(hobby, { label: '그림' });
    categories(phone).remove(categoryOf(phone, '지울 분류').id);
    await phone.record({ amount: 1000, merchant: '화방', categoryId: hobby });
    phone.network = 'on';
    await phone.open();
    await phone.open();

    expect(shownAs(phone, '화방')).toBe('그림');
    await expectSame(phone, { categories: ['그림', '반려동물'], records: ['화방|1000|그림'] });
  });

  it('끊긴 사이 만든 카테고리는 다시 연결된 뒤에도 이 폰의 목록에 남아 있다', async () => {
    const phone = await newPhone();
    await addCategory(phone, '취미');
    phone.network = 'off';
    add(phone, '반려동물');
    await phone.quiet();
    phone.network = 'on';
    await phone.open();

    expect(myCategories(phone)).toEqual(['취미', '반려동물']);
  });

  it('켤 때 카테고리 목록을 받지 못해도 내 카테고리와 기록의 분류가 그대로 보인다', async () => {
    const phone = await newPhone();
    await phone.record({ amount: 1000, merchant: '화방', categoryId: await addCategory(phone, '취미') });
    for (const fault of [500, 'drop'] as const) {
      phone.network = (method, path) => (method === 'GET' && path === CATEGORIES ? fault : null);
      await phone.open();
      expect(phone.connected).toBe(false);
      expect(myCategories(phone)).toEqual(['취미']);
      expect(shownAs(phone, '화방')).toBe('취미');
    }
    phone.network = 'on';
    await phone.open();

    expect(myCategories(phone)).toEqual(['취미']);
    expect((await savedOn(phone.guest()!)).categories).toHaveLength(1);
  });

  describe('가게 낱말표', () => {
    const tables = (phone: Phone) => keywords(phone).useCategoryKeywords.getState();
    /** 지난번에 받아 둔 옛 표. 스타벅스가 엉뚱한 곳에 있다. */
    const OLD = { version: 'old', groups: [{ categoryId: 'shopping', labels: ['쇼핑'], words: ['스타벅스'] }] };
    const withOldTable = () => {
      const phone = keywordPhone();
      phone.disk.set(KEYWORD_KEY, JSON.stringify({ state: OLD, version: 0 }));

      return phone;
    };

    it('한 번도 연결된 적 없는 폰도 앱에 든 낱말표로 분류한다', async () => {
      const phone = keywordPhone();
      phone.network = 'off';
      await phone.open();
      await refresh(phone);

      expect(tables(phone).groups).toBeNull();
      expect(await pay(phone, '스타벅스')).toBe('카페·간식');
    });

    it('받아 둔 낱말표는 껐다 켜고 연결이 없어도 쓴다', async () => {
      const phone = withOldTable();
      phone.network = 'off';
      await phone.open();
      await refresh(phone);

      expect(await pay(phone, '스타벅스')).toBe('쇼핑');
    });

    it('서버의 낱말표가 바뀌었으면 앱을 새로 깔지 않아도 다음에 켤 때부터 새 표로 분류한다', async () => {
      const phone = withOldTable();
      await phone.open();
      await refresh(phone);

      expect(tables(phone).version).not.toBe('old');
      expect(await pay(phone, '스타벅스')).toBe('카페·간식');
    });

    it('새 낱말표를 받다 끊기면 옛 표를 그대로 쓰고, 다음에 켤 때 다시 받는다', async () => {
      const phone = withOldTable();
      phone.network = (_, path) => (path === KEYWORDS ? 'drop' : null);
      await phone.open();
      await refresh(phone);
      expect(tables(phone)).toEqual(OLD);
      phone.network = (_, path) => (path === `${KEYWORDS}/version` ? 500 : null);
      await refresh(phone);
      expect(tables(phone)).toEqual(OLD);
      phone.network = 'on';
      await phone.open();
      await refresh(phone);

      expect(tables(phone).version).not.toBe('old');
    });
  });
});
