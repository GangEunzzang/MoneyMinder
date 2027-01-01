/** 오늘을 포함해 이번 달에 남은 날 수. */
export function daysLeftInMonth(today: Date): number {
  const last = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();

  return last - today.getDate() + 1;
}

type Spending = { budget: number; spent: number; spentToday: number; today: Date };

/**
 * 오늘 쓸 수 있는 돈. 오늘 아침에 남아 있던 예산을 남은 날로 나눠 100원 아래를 버린다.
 * 하루 100원이 안 되면 원 단위로 말한다. 남은 돈이 있는데 0원이라고 하지 않는다.
 * 오늘 쓴 돈을 다시 더하지 않으면 쓸수록 "오늘 몫"이 줄어 하루 안에서 숫자가 흔들린다.
 */
export function dailyAllowance(input: Spending): number | null {
  const { budget, spent, spentToday, today } = input;
  if (budget <= 0) return null;

  const leftThisMorning = budget - spent + spentToday;

  if (leftThisMorning <= 0) return 0;

  const perDay = leftThisMorning / daysLeftInMonth(today);

  return perDay >= 100 ? Math.floor(perDay / 100) * 100 : Math.max(1, Math.floor(perDay));
}

/** 앞으로 하루에 쓸 돈. 오늘 예산을 넘겼으면 아침에 정해진 오늘 몫도 더는 쓸 수 없다. */
export function allowanceAhead(input: Spending): number | null {
  return input.budget > 0 && input.spent >= input.budget ? 0 : dailyAllowance(input);
}
