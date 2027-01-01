import type * as Keywords from '@/features/capture/lib/keywords';

import { Phone } from '../phone';
import { categoryOf, recordOf, labelOf } from '../budget/helpers';

export * from '../budget/helpers';

export const KEYWORDS = '/api/v1/category-keywords';
export const KEYWORD_KEY = 'moneyminder.category-keywords.v1';

/** 가게 낱말표까지 읽는 폰. 화면이 없어 useKeywordSync 대신 refresh 를 직접 부른다. */
export function keywordPhone(): Phone {
  const phone = new Phone();
  phone.extras.keywords = () => require('@/features/capture/lib/keywords');

  return phone;
}

export const keywords = (phone: Phone) => phone.extra<typeof Keywords>('keywords');

export async function refresh(phone: Phone): Promise<void> {
  await keywords(phone).refreshKeywords();
  await phone.quiet();
}

const pad = (n: number) => String(n).padStart(2, '0');
let minutes = 10;

/** 카드 결제 문자를 읽혀 어느 카테고리로 들어갔는지 돌려준다. */
export async function pay(phone: Phone, shop: string): Promise<string> {
  minutes += 3;
  const at = new Date(Date.now() - minutes * 60_000);
  const when = `${pad(at.getMonth() + 1)}/${pad(at.getDate())} ${pad(at.getHours())}:${pad(at.getMinutes())}`;
  const body = `[Web발신]\n신한카드(1234)승인 홍*동 ${(1000 + minutes).toLocaleString('en-US')}원 ${when} ${shop}`;
  const known = new Set(phone.records.map((t) => t.id));
  const reading = phone.app.ingest.ingest({ body, receivedAt: new Date() }, 'paste');
  await phone.quiet();
  const made = phone.records.find((t) => t.merchant === shop && !known.has(t.id));
  if (!made) throw new Error(`결제를 넣지 못했다: ${shop} ${JSON.stringify(reading)}`);

  return labelOf(phone, made.categoryId);
}

/** 기록이 화면에 어느 카테고리로 보이는지. */
export const shownAs = (phone: Phone, merchant: string) => labelOf(phone, recordOf(phone, merchant).categoryId);

export async function rename(phone: Phone, from: string, to: string): Promise<void> {
  phone.app.category.useCategoryStore.getState().update(categoryOf(phone, from).id, { label: to });
  await phone.quiet();
}
