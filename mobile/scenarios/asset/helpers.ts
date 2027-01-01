import type { AssetInput } from '@/shared/lib/api';
import { toDateKey } from '@/shared/lib/format';

import { Person, Phone } from '../phone';
import { type Screen, show, withScreens } from '../report/helpers';
import { call, type Credential, signInTo } from '../server';

export const PATH = '/api/v1/assets';
export const today = () => toDateKey(new Date());

export const asset = (over: Partial<AssetInput> = {}): AssetInput => ({
  name: '비상금',
  amount: 1_000_000,
  asOf: today(),
  kind: 'BANK',
  ...over,
});

export async function newPhone(person?: Person): Promise<Phone> {
  const phone = withScreens(new Phone());
  await phone.open();
  if (person) await phone.login(person);

  return phone;
}

export const assetsOf = (phone: Phone) => phone.app.api.api.assets;

export async function statusOf(request: Promise<unknown>): Promise<number> {
  try {
    await request;

    return 200;
  } catch (error) {
    return (error as { status?: number }).status ?? 0;
  }
}

/** 앱을 거치지 않고 서버에 남은 자산. */
export async function assetsOn(account: Credential): Promise<string[]> {
  const tokens = (await signInTo(account))!;
  const { data } = await call<{ assets: { name: string; amount: number }[] }>('GET', PATH, undefined, tokens.accessToken);

  return data.assets.map((a) => `${a.name} ${a.amount}`);
}

/** 금액 시트에 숫자를 누르고 확인한다. 기록한 금액이 있으면 첫 숫자가 갈아엎는다. */
export async function enterAmount(screen: Screen, amount: number): Promise<void> {
  for (const digit of String(amount)) await screen.press(digit);
  await screen.press('확인');
}

/** 자산 추가 화면에서 이름과 금액을 채운다. */
export async function fillNew(phone: Phone, name: string, amount: number): Promise<Screen> {
  const screen = await show(phone, 'newAsset');
  await screen.type('자산 이름', name);
  await screen.press('얼마인가요?');
  await enterAmount(screen, amount);

  return screen;
}
