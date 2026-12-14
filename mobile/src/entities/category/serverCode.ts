/**
 * 앱 카테고리 ↔ 서버 코드.
 *
 * 앱 기본 카테고리는 서버 기본 카테고리와 1:1 이다. 그룹 예산이 기본 카테고리끼리 묶으려면
 * 모두가 같은 코드를 물고 가야 한다. 사용자가 만든 카테고리만 서버에 올리고 그 코드(store 의 server 맵)를 쓴다.
 */

import { categoryIdOfCode, isIncomeCategory, serverCodeOf } from './store';

const DEFAULT_CODE: Record<string, string> = {
  salary: 'DC001',
  food: 'DC006',
  transport: 'DC007',
  telecom: 'DC009',
  living: 'DC010',
  culture: 'DC012',
  beauty: 'DC013',
  health: 'DC014',
  etc: 'DC017',
  cafe: 'DC018',
  shopping: 'DC019',
  education: 'DC020',
  travel: 'DC021',
  subscription: 'DC022',
};

/** 앱에 짝이 없는 옛 기본 코드는 가까운 앱 카테고리로 읽는다. */
const CODE_TO_APP: Record<string, string> = {
  ...Object.fromEntries(Object.entries(DEFAULT_CODE).map(([id, code]) => [code, id])),
  DC002: 'salary',
  DC003: 'salary',
  DC004: 'salary',
  DC005: 'etc',
  DC008: 'living',
  DC011: 'etc',
  DC015: 'culture',
  DC016: 'etc',
};

export function isDefaultCategory(appCategoryId: string): boolean {
  return appCategoryId in DEFAULT_CODE;
}

/** 내 카테고리이거나 기본 카테고리면 앱 id, 남이 만든 카테고리면 null. */
export function findAppCategoryId(categoryCode: string): string | null {
  return categoryIdOfCode(categoryCode) ?? CODE_TO_APP[categoryCode] ?? null;
}

export function toAppCategoryId(categoryCode: string): string {
  return findAppCategoryId(categoryCode) ?? 'etc';
}

export function toServerCategoryCode(appCategoryId: string): string {
  return DEFAULT_CODE[appCategoryId] ?? serverCodeOf(appCategoryId) ?? DEFAULT_CODE.etc;
}

/** 서버 기본 카테고리 「기타」(수입). 앱의 「기타」로 되돌아온다. */
const OTHER_INCOME_CODE = 'DC005';

/** 서버 기본 카테고리 중 수입인 것. 목록에 없는 옛 id 가 폴백 표로 떨어졌을 때 유형을 여기서 읽는다. */
const INCOME_CODES = new Set(['DC001', 'DC002', 'DC003', 'DC004', 'DC005']);

/**
 * 거래가 물고 갈 코드. 서버는 수입·지출을 카테고리 유형으로 정하므로,
 * 지출 카테고리(「기타」)에 적은 수입을 그대로 올리면 지출로 바뀐다.
 */
export function toServerTransactionCode(appCategoryId: string, type: 'income' | 'expense'): string {
  const code = toServerCategoryCode(appCategoryId);
  if (type !== 'income') return code;

  const income = isIncomeCategory(appCategoryId) ?? INCOME_CODES.has(code);

  return income ? code : OTHER_INCOME_CODE;
}
