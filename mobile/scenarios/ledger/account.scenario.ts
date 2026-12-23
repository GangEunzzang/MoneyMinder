import type * as FilterStore from '@/entities/filter/store';

import { Person, type Phone } from '../phone';
import { call, savedOn, signInTo } from '../server';
import { edit, erase, eraseOnScreen, expectRows, lastMonth, newPhone, openPage, recordOf, today, undo } from './helpers';

const BOOKS = '/api/v1/account-books';

const dropDeletes = (method: string, path: string) => (method === 'DELETE' && path.startsWith(BOOKS) ? 'drop' : null);

async function savedMerchants(person: Person): Promise<(string | null)[]> {
  return (await savedOn(person.account!)).records.map((r) => r.merchant).sort();
}

/** 다른 곳에서 로그인을 끊어 이 폰의 세션이 풀린다. */
async function expire(phone: Phone, person: Person): Promise<void> {
  const { refreshToken } = JSON.parse(phone.keychain.get('moneyminder.session.v1')!) as { refreshToken: string };
  const { accessToken } = (await signInTo(person.account!))!;
  expect((await call('POST', '/api/v1/auth/logout', { refreshToken }, accessToken)).status).toBe(200);
  await phone.open();
  expect(phone.account.kind).toBe('expired');
}

async function member(...merchants: string[]) {
  const phone = await newPhone();
  const person = new Person();
  for (const merchant of merchants) await phone.record({ amount: 1000, merchant });
  await phone.login(person);

  return { phone, person };
}

describe('계정이 바뀔 때의 기록', () => {
  it('서버가 받지 않는 기록이 있어도 사라진다는 말을 보고 고르면 로그아웃된다 (#302)', async () => {
    const { phone, person } = await member('올린것');
    phone.network = (method, path) => (method === 'POST' && path === BOOKS ? 400 : null);
    await phone.record({ amount: 8000, merchant: '못올린것' });
    const page = await openPage(phone, '/preferences');
    await page.press('로그아웃');
    await page.answer('로그아웃');
    expect(page.texts).toContain('기록 1건을 계정에 다 올리지 못했어요');
    expect(page.texts.join()).not.toContain('인터넷');
    expect(phone.account.kind).toBe('social');
    await page.answer('로그아웃');
    page.close();

    expect(phone.account.kind).toBe('signedOut');
    expect(phone.records).toEqual([]);
    expect(await savedMerchants(person)).toEqual(['올린것']);
  });

  it('게스트로 적은 기록을 소셜 계정에 연결한 뒤 고치고 지우고 되돌려도 두 벌이 되지 않는다', async () => {
    const { phone, person } = await member('고칠것', '지울것', '되돌릴것');
    await edit(phone, '고칠것', { amount: 2500 });
    await eraseOnScreen(phone, '지울것');
    await eraseOnScreen(phone, '되돌릴것');
    await undo(phone);
    await phone.open();

    await expectRows(phone, [`고칠것|2500|${today}|`, `되돌릴것|1000|${today}|`], person.account!);
  });

  it('게스트일 때 끊긴 채 지운 기록은 소셜 계정에 연결해도 되살아나지 않는다', async () => {
    const phone = await newPhone();
    await phone.record({ amount: 1000, merchant: '남길것' });
    await phone.record({ amount: 1000, merchant: '지울것' });
    phone.network = 'off';
    await erase(phone, '지울것');
    phone.network = 'on';
    const person = new Person();
    await phone.login(person);
    await phone.open();

    await expectRows(phone, [`남길것|1000|${today}|`], person.account!);
  });

  it('로그아웃하면 내역 · 검색이 비고 걸어 둔 필터도 풀려, 다음 사람은 자기 기록을 모두 본다', async () => {
    const { phone, person } = await member('내가게');
    const other = await member('남의가게');
    phone.extra<typeof FilterStore>('filter').useFilter.getState().apply({ range: 'prevMonth', type: 'income', categoryIds: ['travel'], methodIds: [] });
    expect(await phone.logout()).toBe(0);
    const search = await openPage(phone, '/history/search', { q: '가게' });
    expect(search.texts).toContain('검색 결과가 없어요');
    search.close();

    await phone.login(other.person);
    const history = await openPage(phone, '/history');
    expect(history.texts).toContain('남의가게');
    expect(history.texts).not.toContain('내가게');
    history.close();
    expect(await savedMerchants(person)).toEqual(['내가게']);
    expect(await savedMerchants(other.person)).toEqual(['남의가게']);
  });

  it('로그인이 풀린 사이 지운 기록은 같은 계정으로 다시 로그인하면 서버에서도 지워진다', async () => {
    const { phone, person } = await member('남길것', '지울것');
    await expire(phone, person);
    await erase(phone, '지울것');
    await phone.login(person);
    await phone.open();

    await expectRows(phone, [`남길것|1000|${today}|`], person.account!);
  });

  it('로그인이 풀린 사이 고친 기록은 같은 계정으로 다시 로그인해도 고친 값이다 (#312)', async () => {
    const { phone, person } = await member('점심');
    await expire(phone, person);
    await edit(phone, '점심', { amount: 2500, date: `${lastMonth}-01` });
    await phone.login(person);

    await expectRows(phone, [`점심|2500|${lastMonth}-01|`], person.account!);
  });

  it('로그인이 풀린 사이 새로 적었다가 고치고 지운 기록은 다시 로그인하면 마지막 모습으로만 올라간다', async () => {
    const { phone, person } = await member();
    await expire(phone, person);
    await phone.record({ amount: 1000, merchant: '고칠것' });
    await phone.record({ amount: 1000, merchant: '지울것' });
    await edit(phone, '고칠것', { amount: 2500 });
    await erase(phone, '지울것');
    await phone.login(person);
    await phone.open();

    await expectRows(phone, [`고칠것|2500|${today}|`], person.account!);
  });

  it('서버가 끊긴 사이 지운 기록은 다시 로그인해도 되살아나지 않는다 (#312)', async () => {
    const { phone, person } = await member('남길것', '지울것');
    phone.network = dropDeletes;
    await erase(phone, '지울것');
    phone.network = 'on';
    await phone.logout();
    await phone.open();
    await phone.login(person);

    expect(phone.merchants).toEqual(['남길것']);
    expect(await savedMerchants(person)).toEqual(['남길것']);
  });

  it('탈퇴한 폰의 내역에는 옛 기록이 없고, 새로 적은 기록은 새 계정에만 남는다', async () => {
    const phone = await newPhone();
    await phone.record({ amount: 1000, merchant: '옛기록' });
    const old = recordOf(phone, '옛기록').id;
    await phone.withdraw();
    await phone.open();
    expect(phone.merchants).toEqual([]);
    const detail = await openPage(phone, `/transaction/${old}`);
    expect(detail.texts).toContain('삭제된 거래예요');
    detail.close();
    await phone.record({ amount: 2000, merchant: '새기록' });
    await phone.open();

    expect(phone.merchants).toEqual(['새기록']);
    expect((await savedOn(phone.guest()!)).records.map((r) => r.merchant)).toEqual(['새기록']);
  });
});
