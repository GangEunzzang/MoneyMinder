import { type Fault, Phone } from '../phone';
import { linesOf, show } from '../report/helpers';
import { asset, assetsOf, assetsOn, enterAmount, fillNew, newPhone, PATH } from './helpers';

const break_ = (phone: Phone, verb: string, fault: Fault) => {
  phone.network = (method, path) => (method === verb && path.startsWith(PATH) ? fault : null);
};

it('연결이 끊긴 채 자산을 처음 열면 빈 자산이라고 하지 않고, 연결되면 다시 불러온다', async () => {
  const phone = await newPhone();
  await assetsOf(phone).create(asset());
  phone.network = 'off';
  const screen = await show(phone, 'assets');
  expect(screen.lines).not.toContain('적어 둔 자산이 없어요');
  expect(screen.lines).toContain('연결되면 볼 수 있어요');
  phone.network = 'on';
  await screen.press('다시 시도');
  expect(screen.lines).toContain('비상금');
  screen.close();
});

it('한 번 본 자산은 연결이 끊겨도 마지막으로 본 금액이 보인다', async () => {
  const phone = await newPhone();
  const { assetId } = await assetsOf(phone).create(asset());
  await linesOf(phone, 'assets');
  await linesOf(phone, 'asset', { id: String(assetId) });
  phone.network = 'off';

  expect(await linesOf(phone, 'assets')).toContain('비상금');
  expect(await linesOf(phone, 'asset', { id: String(assetId) })).toContain('1,000,000원');
});

it.each<[string, Fault]>([['연결이 끊겨', 'drop'], ['서버가 500 으로 거절해', 500]])(
  '%s 저장하지 못하면 못 했다고 말하고, 적은 이름 · 금액이 남아 다시 저장하면 하나만 생긴다',
  async (_, fault) => {
    const phone = await newPhone();
    const screen = await fillNew(phone, '적금', 10_000);
    break_(phone, 'POST', fault);
    await screen.press('저장');
    expect(screen.lines).toEqual(expect.arrayContaining(['자산을 저장하지 못했어요', '10,000원']));
    expect(screen.went).toEqual([]);
    phone.network = 'on';
    await screen.press('저장');
    expect(screen.went).toHaveLength(1);
    screen.close();

    expect(await assetsOn(phone.guest()!)).toEqual(['적금 10000']);
  },
);

it.failing('저장 응답을 잃어 다시 저장해도 자산이 두 개가 되지 않는다 (#313)', async () => {
  const phone = await newPhone();
  const screen = await fillNew(phone, '적금', 10_000);
  break_(phone, 'POST', 'lostReply');
  await screen.press('저장');
  phone.network = 'on';
  await screen.press('저장');
  screen.close();

  expect(await assetsOn(phone.guest()!)).toEqual(['적금 10000']);
});

it('금액을 고치지 못하면 못 했다고 말하고 예전 금액이 보이며, 다시 고치면 저장된다', async () => {
  const phone = await newPhone();
  const { assetId } = await assetsOf(phone).create(asset());
  const screen = await show(phone, 'asset', { id: String(assetId) });
  break_(phone, 'PUT', 'drop');
  await screen.press('금액 고치기');
  await enterAmount(screen, 5);
  expect(screen.lines).toEqual(expect.arrayContaining(['금액을 고치지 못했어요', '1,000,000원']));
  phone.network = 'on';
  await screen.press('금액 고치기');
  await enterAmount(screen, 5);
  screen.close();

  expect(await assetsOn(phone.guest()!)).toEqual(['비상금 5']);
});

it('고친 금액의 응답을 잃어도 다시 고치면 마지막 금액 하나로 남는다', async () => {
  const phone = await newPhone();
  const { assetId } = await assetsOf(phone).create(asset());
  const screen = await show(phone, 'asset', { id: String(assetId) });
  break_(phone, 'PUT', 'lostReply');
  await screen.press('금액 고치기');
  await enterAmount(screen, 5);
  phone.network = 'on';
  await screen.press('금액 고치기');
  await enterAmount(screen, 6);
  expect(screen.lines).toContain('6원');
  screen.close();

  expect(await assetsOn(phone.guest()!)).toEqual(['비상금 6']);
});

it('삭제하지 못하면 화면을 닫지 않고 자산이 남아 있다', async () => {
  const phone = await newPhone();
  const { assetId } = await assetsOf(phone).create(asset());
  const screen = await show(phone, 'asset', { id: String(assetId) });
  break_(phone, 'DELETE', 'drop');
  await screen.press('자산 삭제');
  await screen.press('삭제');
  expect(screen.lines).toContain('삭제하지 못했어요');
  expect(screen.backs).toBe(0);
  screen.close();

  expect(await assetsOn(phone.guest()!)).toEqual(['비상금 1000000']);
});

it.failing('삭제 응답을 잃은 뒤 다시 삭제하면 이미 지워진 자산이니 화면이 닫힌다 (#331)', async () => {
  const phone = await newPhone();
  const { assetId } = await assetsOf(phone).create(asset());
  const screen = await show(phone, 'asset', { id: String(assetId) });
  break_(phone, 'DELETE', 'lostReply');
  await screen.press('자산 삭제');
  await screen.press('삭제');
  phone.network = 'on';
  await screen.press('자산 삭제');
  await screen.press('삭제');
  const { backs } = screen;
  screen.close();

  expect(await assetsOn(phone.guest()!)).toEqual([]);
  expect(backs).toBe(1);
});
