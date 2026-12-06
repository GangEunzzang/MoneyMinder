/** 오늘을 포함해 이번 달에 남은 날 수. */
export function daysLeftInMonth(today: Date): number {
  const last = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();

  return last - today.getDate() + 1;
}

/**
 * 오늘 쓸 수 있는 돈. 오늘 아침에 남아 있던 예산을 남은 날로 나눠 100원 아래를 버린다.
 * 오늘 쓴 돈을 다시 더하지 않으면 쓸수록 "오늘 몫"이 줄어 하루 안에서 숫자가 흔들린다.
 */
export function dailyAllowance(input: {
  budget: number;
  spent: number;
  spentToday: number;
  today: Date;
}): number | null {
  const { budget, spent, spentToday, today } = input;
  if (budget <= 0) return null;

  const leftThisMorning = budget - spent + spentToday;

  return Math.max(0, Math.floor(leftThisMorning / daysLeftInMonth(today) / 100) * 100);
}
