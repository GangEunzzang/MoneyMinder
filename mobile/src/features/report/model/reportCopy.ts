import { monthKey } from "@/entities/transaction/model";
import { monthShort, withParticle, wonShort } from "@/shared/lib/format";

import type { Average, Change } from "./report";

function monthNum(ym: string): number {
  return Number(ym.slice(5));
}

export function spentSentence(
  ym: string,
  expense: number,
  beforeStart: boolean,
  today: Date = new Date(),
): string {
  const month = monthShort(ym, today);
  if (beforeStart) return `${month}에는 기록이 없어요`;
  if (expense <= 0)
    return ym === monthKey(today)
      ? `${month}에는 아직 쓴 돈이 없어요`
      : `${month}에는 쓴 돈이 없어요`;

  return `${month}에 ${wonShort(expense)} 썼어요`;
}

/** 평균 줄은 「강조 · 나머지」 두 조각. 평균이 없으면 강조 없이 한 문장. */
export function averageLine(
  avg: Average | null,
  ym: string,
  today: Date = new Date(),
): { lead: string | null; rest: string } {
  const running = ym === monthKey(today);
  const asOf = running ? `${monthNum(ym)}월 ${today.getDate()}일까지` : null;

  if (avg == null) return { lead: null, rest: "평균은 다음 달부터 보여요" };

  const span =
    avg.from === avg.to
      ? `${monthNum(avg.from)}월`
      : `${monthNum(avg.from)}–${monthNum(avg.to)}월`;

  return {
    lead: `월 평균 ${wonShort(avg.amount)}`,
    rest: [span, asOf].filter(Boolean).join(" · "),
  };
}

export function changeSentence(change: Change, categoryLabel: string): string {
  const scope = change.running ? "지난달 이맘때보다" : "지난달보다";

  return `${withParticle(categoryLabel, "이", "가")} ${scope} ${wonShort(change.diff)} ${change.diff > 0 ? "늘었어요" : "줄었어요"}`;
}
