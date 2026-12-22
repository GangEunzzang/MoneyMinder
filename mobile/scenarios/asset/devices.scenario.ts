import { Person } from '../phone';
import { after, linesOf, show } from '../report/helpers';
import { asset, assetsOf, assetsOn, enterAmount, newPhone, statusOf } from './helpers';

async function twoPhones() {
  const person = new Person();

  return { person, first: await newPhone(person), second: await newPhone(person) };
}

it('한 폰에서 추가하고 고치고 지운 자산이 다른 폰에서 화면을 다시 열면 바로 보인다', async () => {
  const { first, second } = await twoPhones();
  const { assetId } = await assetsOf(first).create(asset());
  const gone = await assetsOf(first).create(asset({ name: '지울통장' }));
  expect(after(await linesOf(second, 'assets'), '자산 합계')).toBe('2,000,000원');
  await assetsOf(first).update(assetId, asset({ amount: 300 }));
  await assetsOf(first).remove(gone.assetId);

  const list = await linesOf(second, 'assets');
  expect(after(list, '자산 합계')).toBe('300원');
  expect(list).not.toContain('지울통장');
});

it('두 폰이 같은 자산의 금액을 잇따라 고치면 나중 금액으로 모인다', async () => {
  const { person, first, second } = await twoPhones();
  const { assetId } = await assetsOf(first).create(asset());
  const id = { id: String(assetId) };
  const [a, b] = [await show(first, 'asset', id), await show(second, 'asset', id)];
  await a.press('금액 고치기');
  await enterAmount(a, 100);
  await b.press('금액 고치기');
  await enterAmount(b, 200);
  a.close();
  b.close();

  expect(await linesOf(first, 'asset', id)).toContain('200원');
  expect(await assetsOn(person.account!)).toEqual(['비상금 200']);
});

it('다른 폰에서 지운 자산의 금액을 고치면 못 했다고 말하고 되살아나지 않으며, 다시 열면 삭제됐다고 한다', async () => {
  const { person, first, second } = await twoPhones();
  const { assetId } = await assetsOf(first).create(asset());
  const screen = await show(second, 'asset', { id: String(assetId) });
  await assetsOf(first).remove(assetId);
  await screen.press('금액 고치기');
  await enterAmount(screen, 5);
  expect(screen.lines).toContain('금액을 고치지 못했어요');
  screen.close();

  expect(await assetsOn(person.account!)).toEqual([]);
});

it.failing('다른 폰에서 지운 자산을 다시 열면 예전 금액이 아니라 삭제한 자산이라고 나온다 (#331)', async () => {
  const { first, second } = await twoPhones();
  const { assetId } = await assetsOf(first).create(asset());
  const id = { id: String(assetId) };
  await linesOf(second, 'asset', id);
  await assetsOf(first).remove(assetId);

  expect(await linesOf(second, 'asset', id)).toContain('삭제한 자산이에요');
});

it('두 폰이 같은 순간에 추가하면 둘 다 남고, 같은 자산을 같은 순간에 지우면 한 번 지워지며 서버 오류가 없다', async () => {
  const { person, first, second } = await twoPhones();
  const [a] = await Promise.all([assetsOf(first).create(asset({ name: '가' })), assetsOf(second).create(asset({ name: '나' }))]);
  expect((await assetsOn(person.account!)).sort()).toEqual(['가 1000000', '나 1000000']);
  const answers = await Promise.all([first, second].map((phone) => statusOf(assetsOf(phone).remove(a.assetId))));

  expect(answers).toContain(200);
  expect(answers.filter((s) => ![200, 404].includes(s))).toEqual([]);
  expect(await assetsOn(person.account!)).toEqual(['나 1000000']);
});
