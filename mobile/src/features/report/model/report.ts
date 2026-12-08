import {
  filterMonth,
  isExpense,
  monthKey,
  sumByCategory,
  sumExpense,
  type Transaction,
} from "@/entities/transaction/model";
import { shiftMonth } from "@/shared/lib/format";

export const CHART_MONTHS = 6;

/** 이보다 작은 차이는 알약으로 띄우지 않는다. 몇 천 원 오르내림은 「바뀐 것」이 아니다. */
export const CHANGE_MIN = 10_000;

export type MonthBar = {
  ym: string;
  expense: number;
  selected: boolean;
  /** 첫 기록보다 앞선 달. 막대를 그리지 않는다 — 0원 막대가 늘어서면 화면이 깨져 보인다. */
  beforeStart: boolean;
};

export type Average = {
  amount: number;
  /** 평균에 넣은 첫 달 · 마지막 달. 한 달뿐이면 둘이 같다. */
  from: string;
  to: string;
  months: number;
};

export type Change = { categoryId: string; diff: number; running: boolean };

export type ShareRow = {
  key: string;
  label: string;
  amount: number;
  count: number;
  /** 이 달 지출에서 차지하는 비중 (0~100). */
  share: number;
};

export function firstRecordMonth(txns: readonly Transaction[]): string | null {
  let first: string | null = null;
  for (const t of txns) {
    if (!isExpense(t)) continue;
    const ym = t.date.slice(0, 7);
    if (first == null || ym < first) first = ym;
  }

  return first;
}

export function monthBars(
  txns: readonly Transaction[],
  ym: string,
  months = CHART_MONTHS,
): MonthBar[] {
  const first = firstRecordMonth(txns);

  return Array.from({ length: months }, (_, i) => {
    const key = shiftMonth(ym, i - (months - 1));

    return {
      ym: key,
      expense: sumExpense(filterMonth(txns, key)),
      selected: key === ym,
      beforeStart: first == null || key < first,
    };
  });
}

/**
 * 끝난 달만 평균에 넣는다. 진행 중인 달을 넣으면 8일치가 평균을 끌어내린다.
 * 첫 기록 전의 달도 뺀다 — 앱을 쓰기 전의 0원은 아낀 게 아니다.
 * 들어갈 달이 하나도 없으면 null: 평균선도 평균 문장도 그리지 않는다.
 */
export function monthAverage(
  bars: readonly MonthBar[],
  today: Date = new Date(),
): Average | null {
  const now = monthKey(today);
  const counted = bars.filter((b) => !b.beforeStart && b.ym < now);
  if (counted.length === 0) return null;

  const total = counted.reduce((sum, b) => sum + b.expense, 0);

  return {
    amount: Math.round(total / counted.length),
    from: counted[0].ym,
    to: counted[counted.length - 1].ym,
    months: counted.length,
  };
}

function sumUntil(
  txns: readonly Transaction[],
  ym: string,
  day: number,
): Map<string, number> {
  return sumByCategory(
    filterMonth(txns, ym).filter((t) => Number(t.date.slice(8)) <= day),
  );
}

/**
 * 지난달과 견줘 가장 크게 달라진 카테고리 하나. 진행 중인 달은 지난달 같은 날까지만 견준다
 * (`monthPace` 와 같은 기준). 지난달 기록이 없거나 차이가 `CHANGE_MIN` 보다 작으면 null.
 */
export function biggestChange(
  txns: readonly Transaction[],
  ym: string,
  today: Date = new Date(),
): Change | null {
  const prev = shiftMonth(ym, -1);
  if (sumExpense(filterMonth(txns, prev)) <= 0) return null;

  const running = ym === monthKey(today);
  let current: Map<string, number>;
  let previous: Map<string, number>;

  if (running) {
    const [py, pm] = prev.split("-").map(Number);
    const day = today.getDate();
    current = sumUntil(txns, ym, day);
    previous = sumUntil(
      txns,
      prev,
      Math.min(day, new Date(py, pm, 0).getDate()),
    );
  } else {
    current = sumByCategory(filterMonth(txns, ym));
    previous = sumByCategory(filterMonth(txns, prev));
  }

  let best: Change | null = null;
  for (const id of new Set([...current.keys(), ...previous.keys()])) {
    const diff = (current.get(id) ?? 0) - (previous.get(id) ?? 0);
    if (Math.abs(diff) < CHANGE_MIN) continue;
    if (best == null || Math.abs(diff) > Math.abs(best.diff))
      best = { categoryId: id, diff, running };
  }

  return best;
}

function rank(groups: Map<string, ShareRow>, total: number): ShareRow[] {
  return [...groups.values()]
    .filter((r) => r.amount > 0)
    .map((r) => ({
      ...r,
      share: total > 0 ? Math.round((r.amount / total) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export function categoryShares(
  txns: readonly Transaction[],
  ym: string,
): ShareRow[] {
  const spent = filterMonth(txns, ym).filter(isExpense);
  const groups = new Map<string, ShareRow>();

  for (const t of spent) {
    const row = groups.get(t.categoryId) ?? {
      key: t.categoryId,
      label: t.categoryId,
      amount: 0,
      count: 0,
      share: 0,
    };
    row.amount += t.amount;
    row.count += 1;
    groups.set(t.categoryId, row);
  }

  return rank(groups, sumExpense(spent));
}

/** 가게 이름이 없는 기록은 이 열쇠 하나로 모은다. */
export const NO_STORE = "";

/** 가게는 기록에 적힌 이름(`merchant`)으로 묶는다. 띄어쓰기 · 대소문자만 다른 이름은 같은 가게다. */
export function storeShares(
  txns: readonly Transaction[],
  ym: string,
): ShareRow[] {
  const spent = filterMonth(txns, ym).filter(isExpense);
  const groups = new Map<string, ShareRow>();

  for (const t of spent) {
    const name = t.merchant.trim();
    const key = name === "" ? NO_STORE : name.replace(/\s+/g, "").toLowerCase();
    const row = groups.get(key) ?? {
      key,
      label: name,
      amount: 0,
      count: 0,
      share: 0,
    };
    row.amount += t.amount;
    row.count += 1;
    groups.set(key, row);
  }

  const ranked = rank(groups, sumExpense(spent));
  const unnamed = ranked.filter((r) => r.key === NO_STORE);

  return [...ranked.filter((r) => r.key !== NO_STORE), ...unnamed];
}

/** 가게 목록에 처음부터 펼쳐 둘 개수. 나머지는 한 줄로 접는다 — 한 번 간 가게가 수십 줄 이어지면 위가 묻힌다. */
export const STORE_LIMIT = 8;

export type StoreList = {
  top: ShareRow[];
  /** 접힌 가게들. 펼치면 그대로 이어 붙인다. */
  rest: ShareRow[];
  /** 이름 없이 적은 기록 묶음. 늘 맨 아래 한 줄. */
  unnamed: ShareRow | null;
};

export function storeList(
  rows: readonly ShareRow[],
  limit = STORE_LIMIT,
): StoreList {
  const named = rows.filter((r) => r.key !== NO_STORE);

  return {
    top: named.slice(0, limit),
    rest: named.slice(limit),
    unnamed: rows.find((r) => r.key === NO_STORE) ?? null,
  };
}
