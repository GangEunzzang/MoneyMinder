import { isExpense, toDateKey, type Transaction } from '@/entities/transaction/model';

/** 오늘 확인의 상태. */
export type PendingDay = {
  /** 아직 확인하지 않아 성공으로 세지 않는 오늘. 확인했으면 null. */
  key: string | null;
  /** 처음으로 무지출을 확인한 날. 지출이 없던 사람은 기록 대신 이날부터 센다. */
  since: string | null;
};

const CONFIRMED: PendingDay = { key: null, since: null };

/**
 * 무지출 판정 (DECISIONS 핵심 정책): 하루 지출 합계가 0원이면 무지출.
 * 수입만 있는 날도 무지출이다 — 아낀 것과 번 것은 다른 축이니까.
 */
export function isNoSpendDay(
  txns: readonly Transaction[],
  dateKey: string,
  pending: PendingDay = CONFIRMED,
): boolean {
  if (dateKey === pending.key) return false;

  return !txns.some((t) => t.date === dateKey && isExpense(t));
}

/**
 * 아직 성공으로 세지 않는 날. 오늘은 끝나지 않아 지출이 없다는 것만으로는 성공이 아니라
 * 사용자가 확인한 뒤에야 센다.
 */
export function pendingDay(confirmedDays: readonly string[], today: Date): PendingDay {
  const key = toDateKey(today);
  const past = confirmedDays.filter((day) => day <= key).sort();

  return { key: confirmedDays.includes(key) ? null : key, since: past[0] ?? null };
}

export function spentOn(txns: readonly Transaction[], dateKey: string): boolean {
  return txns.some((t) => t.date === dateKey && isExpense(t));
}

/** 가장 이른 기록의 날짜. 이전 날들은 "안 쓴 날"이 아니라 "앱을 안 쓴 날"이다. */
export function firstRecordDate(txns: readonly Transaction[]): string | null {
  let earliest: string | null = null;

  for (const t of txns) {
    if (earliest == null || t.date < earliest) earliest = t.date;
  }

  return earliest;
}

/** 세기 시작하는 날. 첫 기록과 첫 확인 가운데 이른 쪽이다. */
export function firstDay(txns: readonly Transaction[], pending: PendingDay = CONFIRMED): string | null {
  const recorded = firstRecordDate(txns);
  if (recorded == null || pending.since == null) return recorded ?? pending.since;

  return recorded < pending.since ? recorded : pending.since;
}

/** 그 달에서 무지출로 치는 날들. 달력의 표시와 합계가 같은 규칙을 쓰도록 여기 한 곳에서 정한다. */
export function noSpendKeysInMonth(
  txns: readonly Transaction[],
  ym: string,
  today: Date,
  pending: PendingDay = CONFIRMED,
): Set<string> {
  const keys = new Set<string>();
  const first = firstDay(txns, pending);
  if (first == null) return keys;

  const [y, m] = ym.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const todayKey = toDateKey(today);

  for (let day = 1; day <= lastDay; day += 1) {
    const key = `${ym}-${String(day).padStart(2, '0')}`;
    // 아직 오지 않은 날은 세지 않는다. 미래를 성공으로 계산하면 숫자가 거짓말이 된다.
    if (key > todayKey) break;
    // 첫 기록 전은 세지 않는다. 기록이 없는 달을 "30일 무지출"이라 부르면 결산이 거짓말을 한다.
    if (key < first) continue;
    if (isNoSpendDay(txns, key, pending)) keys.add(key);
  }

  return keys;
}

export function noSpendDaysInMonth(
  txns: readonly Transaction[],
  ym: string,
  today: Date,
  pending: PendingDay = CONFIRMED,
): number {
  return noSpendKeysInMonth(txns, ym, today, pending).size;
}

/**
 * 연속 무지출 스트릭. 오늘부터 첫 기록까지 거슬러 세되, 오늘 지출이 있으면 어제까지로 본다.
 * (오늘은 아직 안 끝났으므로 오늘의 지출이 어제까지의 기록을 무효화하지 않는다.)
 */
export function currentStreak(
  txns: readonly Transaction[],
  today: Date,
  pending: PendingDay = CONFIRMED,
): number {
  const first = firstDay(txns, pending);
  if (first == null) return 0;

  const cursor = new Date(today);
  let streak = 0;

  if (!isNoSpendDay(txns, toDateKey(cursor), pending)) cursor.setDate(cursor.getDate() - 1);

  while (toDateKey(cursor) >= first && isNoSpendDay(txns, toDateKey(cursor), pending)) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}

/** 가장 길었던 연속 무지출. 첫 기록부터 오늘까지만 본다 — 그 전은 앱을 쓰지 않은 날이다. */
export function longestStreak(
  txns: readonly Transaction[],
  today: Date,
  pending: PendingDay = CONFIRMED,
): number {
  return bestNoSpend(txns, today, pending).streak;
}

/** 지금까지의 최고 기록. 한 번 이룬 것은 오늘 쓰거나 달이 바뀌어도 줄지 않는다. */
export function bestNoSpend(
  txns: readonly Transaction[],
  today: Date,
  pending: PendingDay = CONFIRMED,
): { streak: number; month: number } {
  const first = firstDay(txns, pending);
  const best = { streak: 0, month: 0 };
  if (first == null) return best;

  const spent = new Set(txns.filter(isExpense).map((t) => t.date));
  const todayKey = toDateKey(today);
  const cursor = new Date(`${first}T00:00:00`);
  let run = 0;
  let inMonth = 0;

  for (let key = first; key <= todayKey; key = toDateKey(cursor)) {
    if (key.endsWith('-01')) inMonth = 0;

    const quiet = !spent.has(key) && key !== pending.key;
    run = quiet ? run + 1 : 0;
    if (quiet) inMonth += 1;
    best.streak = Math.max(best.streak, run);
    best.month = Math.max(best.month, inMonth);
    cursor.setDate(cursor.getDate() + 1);
  }

  return best;
}

/** 주간 미션 진행: 월~일 중 무지출인 날. */
export function weekProgress(
  txns: readonly Transaction[],
  weekStart: Date,
  today: Date,
  pending: PendingDay = CONFIRMED,
): { done: boolean[]; spent: boolean[]; achieved: number } {
  const todayKey = toDateKey(today);
  const first = firstDay(txns, pending);
  const done: boolean[] = [];
  const spent: boolean[] = [];

  for (let i = 0; i < 7; i += 1) {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    const key = toDateKey(d);
    const counted = first != null && key >= first && key <= todayKey;
    done.push(counted && isNoSpendDay(txns, key, pending));
    spent.push(counted && !isNoSpendDay(txns, key));
  }

  return { done, spent, achieved: done.filter(Boolean).length };
}

export function startOfWeek(d: Date): Date {
  const copy = new Date(d);
  const offset = (copy.getDay() + 6) % 7;
  copy.setDate(copy.getDate() - offset);
  copy.setHours(0, 0, 0, 0);

  return copy;
}

/** 아낀 돈 = 평소 하루 평균 지출 × 무지출 일수. 근거 없는 숫자를 만들지 않는다. */
export function savedAmount(avgDailySpend: number, noSpendDays: number): number {
  return Math.max(0, Math.round(avgDailySpend * noSpendDays));
}

function spendByDate(txns: readonly Transaction[]): Map<string, number> {
  const byDate = new Map<string, number>();

  for (const t of txns) {
    if (!isExpense(t)) continue;
    byDate.set(t.date, (byDate.get(t.date) ?? 0) + t.amount);
  }

  return byDate;
}

/**
 * "평소 하루" 지출 평균. 무지출인 날은 분모에서 뺀다 —
 * 안 쓴 날까지 포함하면 평균이 낮아져서 아낀 돈이 실제보다 작게 나온다.
 */
export function avgSpendPerSpendingDay(txns: readonly Transaction[]): number {
  const byDate = spendByDate(txns);

  if (byDate.size === 0) return 0;

  let total = 0;
  for (const amount of byDate.values()) total += amount;

  return Math.round(total / byDate.size);
}

/** 평균을 믿으려면 최소한 이만큼은 쓴 날이 있어야 한다. */
const MIN_SPENDING_DAYS = 5;

/**
 * 무지출로 아낀 돈. 표본이 적으면 null —
 * 두어 건 기록한 사람에게 "94만원 아꼈어요"는 격려가 아니라 거짓말이 된다.
 */
export function noSpendSavings(
  monthTxns: readonly Transaction[],
  noSpendDays: number,
): { amount: number; spendingDays: number } | null {
  const spendingDays = spendByDate(monthTxns).size;

  if (spendingDays < MIN_SPENDING_DAYS) return null;

  return { amount: savedAmount(avgSpendPerSpendingDay(monthTxns), noSpendDays), spendingDays };
}
