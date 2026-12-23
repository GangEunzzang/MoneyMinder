import { daysBetween } from '@/shared/lib/format';
import { toServerId } from '@/shared/lib/serverId';

import { findMerchant, MERCHANT_LOGOS } from './merchantMark';
import { type Transaction } from './model';

/** 목록에 한 번에 보여 주는 줄 수. 이번 거래도 여기에 든다. */
export const HISTORY_ROWS = 4;

function plainName(merchant: string): string {
  return merchant.trim().replace(/\s+/g, ' ');
}

/**
 * 같은 가게로 묶는 열쇠. 로고가 있는 브랜드는 지점이 달라도 하나로 묶고,
 * 나머지는 이름이 똑같을 때만 묶는다. 「김밥천국 역삼점」과 「강남점」을 같은 가게로 볼 근거가 없다.
 */
export function shopKey(merchant: string): string | null {
  const name = plainName(merchant);
  if (!name) return null;

  const brand = findMerchant(name, MERCHANT_LOGOS);

  return brand ? `brand:${brand.words[0]}` : `name:${name.toLowerCase()}`;
}

export function shopName(merchant: string): string {
  const name = plainName(merchant);

  return findMerchant(name, MERCHANT_LOGOS)?.words[0] ?? name;
}

/** 서버 번호는 자릿수가 달라 글자로 견주면 뒤집힌다. 번호가 없는 것은 방금 적어 아직 못 올린 것이다. */
function newerId(a: string, b: string): number {
  const [x, y] = [toServerId(a), toServerId(b)];
  if (x != null && y != null) return x - y;
  if (x == null && y == null) return a.localeCompare(b, undefined, { numeric: true });

  return x == null ? 1 : -1;
}

function newestFirst(a: Transaction, b: Transaction): number {
  return (
    b.date.localeCompare(a.date) ||
    (b.occurredAt ?? '').localeCompare(a.occurredAt ?? '') ||
    newerId(b.id, a.id)
  );
}

function sum(rows: readonly Transaction[]): number {
  return rows.reduce((total, t) => total + t.amount, 0);
}

function dateOf(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);

  return new Date(y, m - 1, d);
}

/** 이번 거래가 꼭 들어가는 창. 앞선 방문이 모자라면 더 최근 방문으로 채운다. */
function windowAround(rows: readonly Transaction[], current: Transaction): Transaction[] {
  const at = rows.findIndex((t) => t.id === current.id);
  const start = Math.min(Math.max(at, 0), Math.max(0, rows.length - HISTORY_ROWS));

  return rows.slice(start, start + HISTORY_ROWS);
}

export type ShopHistory = {
  /** 이번 거래를 포함해 최신순으로 몇 줄만. */
  rows: Transaction[];
  /** 같은 가게의 기록 전부, 최신순. */
  all: Transaction[];
  total: number;
  monthCount: number;
  monthTotal: number;
  /** 이번 거래보다 앞선 방문의 평균. 백 원 단위. 앞선 방문이 없으면 null. */
  usual: number | null;
  /** 바로 앞선 방문과의 날짜 차이. 처음이면 null. */
  daysSinceLast: number | null;
};

export function shopHistory(txns: readonly Transaction[], current: Transaction): ShopHistory | null {
  const key = shopKey(current.merchant);
  if (key == null) return null;

  const all = txns
    .filter((t) => t.type === current.type && shopKey(t.merchant) === key)
    .sort(newestFirst);
  const at = all.findIndex((t) => t.id === current.id);
  const earlier = at < 0 ? [] : all.slice(at + 1);
  const month = all.filter((t) => t.date.startsWith(current.date.slice(0, 7)));

  return {
    rows: windowAround(all, current),
    all,
    total: all.length,
    monthCount: month.length,
    monthTotal: sum(month),
    usual: earlier.length > 0 ? Math.round(sum(earlier) / earlier.length / 100) * 100 : null,
    daysSinceLast: earlier.length > 0 ? daysBetween(dateOf(earlier[0].date), dateOf(current.date)) : null,
  };
}

export type CategoryMonth = {
  rows: Transaction[];
  all: Transaction[];
  total: number;
  monthCount: number;
  monthTotal: number;
  /** 그날 같은 방향(지출 · 수입)으로 오간 돈 전부. 카테고리를 가리지 않는다. */
  dayTotal: number;
};

/** 가게 이름이 없는 기록은 그 달의 같은 카테고리로 맥락을 준다. */
export function categoryMonth(txns: readonly Transaction[], current: Transaction): CategoryMonth {
  const sameType = txns.filter((t) => t.type === current.type);
  const month = sameType
    .filter((t) => t.categoryId === current.categoryId && t.date.startsWith(current.date.slice(0, 7)))
    .sort(newestFirst);

  return {
    rows: windowAround(month, current),
    all: month,
    total: month.length,
    monthCount: month.length,
    monthTotal: sum(month),
    dayTotal: sum(sameType.filter((t) => t.date === current.date)),
  };
}

export function sinceLastLabel(days: number | null): string {
  if (days == null) return '처음';

  return days === 0 ? '같은 날' : `${days}일 전`;
}
