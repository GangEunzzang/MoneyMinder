import { wonUnit } from '@/shared/lib/format';

export type SpendOfIncome = {
  /** 0~1 */
  ratio: number;
  caption: string;
  over: boolean;
};

/** 수입이 없으면 비율을 말할 수 없어 null. */
export function spendOfIncome(spend: number, income: number): SpendOfIncome | null {
  if (income <= 0) return null;
  if (spend <= 0) return { ratio: 0, caption: '아직 쓴 돈이 없어요', over: false };
  if (spend > income) {
    return { ratio: 1, caption: `수입보다 ${wonUnit(spend - income)} 더 썼어요`, over: true };
  }

  const pct = Math.max(1, Math.round((spend / income) * 100));

  return { ratio: spend / income, caption: `수입의 ${pct}%를 썼어요`, over: false };
}

export type MonthSummaryFooter = {
  bar: { ratio: number; over: boolean } | null;
  share: string | null;
  noSpend: string | null;
};

/**
 * 요약 네모 아래 한 줄. 걸러 보는 동안은 걸러진 지출을 한 달 전체 수입 · 무지출과
 * 견줄 수 없어 통째로 내린다.
 */
export function monthSummaryFooter(
  spend: number,
  income: number,
  opts: { noSpendDays?: number; filtered?: boolean } = {},
): MonthSummaryFooter | null {
  if (opts.filtered) return null;

  const share = spendOfIncome(spend, income);
  const noSpend = opts.noSpendDays && opts.noSpendDays > 0 ? `무지출 ${opts.noSpendDays}일` : null;
  if (!share && !noSpend) return null;

  return {
    bar: share ? { ratio: share.ratio, over: share.over } : null,
    share: share?.caption ?? null,
    noSpend,
  };
}
