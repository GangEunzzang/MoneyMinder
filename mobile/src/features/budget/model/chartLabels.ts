import { GAP_MIN } from './budgetCopy';

export type ChartLabelKind = 'today' | 'plan' | 'merged';

export type ChartLabel = {
  kind: ChartLabelKind;
  left: number;
  top: number;
  width: number;
};

export type ChartLabelInput = {
  width: number;
  /** 오늘 점의 x. 두 표시 모두 이 세로줄에 붙는다. */
  dotX: number;
  actual: { y: number; value: number };
  /** 지난 달이면 null — 오늘이 없으니 표시도 없다. */
  plan: { y: number; value: number } | null;
  labelW: number;
  mergedW: number;
  labelH: number;
  /** 점과 표시 사이 간격. */
  gap: number;
};

/**
 * 오늘 · 계획 표시 자리. 둘 중 위에 있는 점의 표시는 그 점 위로, 아래 점의 표시는 그 점 아래로 보낸다.
 * 위아래로 갈라 두면 두 점이 아무리 가까워도 글자가 겹치지 않는다.
 * 차트는 위아래로 표시 한 줄 높이만큼 비워 두므로(`labelBand`) 위 · 아래로 내보내도 잘리지 않는다.
 * 값 차이가 1만 원보다 작으면 두 표시가 같은 말이라 하나로 합친다.
 */
export function placeChartLabels(input: ChartLabelInput): ChartLabel[] {
  const { width, dotX, actual, plan, labelW, mergedW, labelH, gap } = input;
  const box = (w: number) => Math.min(Math.max(0, dotX - w / 2), Math.max(0, width - w));
  const above = (y: number) => y - gap - labelH;
  const below = (y: number) => y + gap;

  if (!plan) return [];

  if (Math.abs(actual.value - plan.value) < GAP_MIN) {
    return [
      {
        kind: 'merged',
        left: box(mergedW),
        top: below(actual.y),
        width: mergedW,
      },
    ];
  }

  const actualIsUpper = actual.y < plan.y;

  return [
    {
      kind: 'today',
      left: box(labelW),
      top: actualIsUpper ? above(actual.y) : below(actual.y),
      width: labelW,
    },
    {
      kind: 'plan',
      left: box(labelW),
      top: actualIsUpper ? below(plan.y) : above(plan.y),
      width: labelW,
    },
  ];
}

/** 위아래로 비워 둘 높이. 맨 위 · 맨 아래 점의 표시가 차트 안에 들어오게 한다. */
export function labelBand(labelH: number, gap: number): number {
  return labelH + gap;
}

export function overlaps(a: ChartLabel, b: ChartLabel, labelH: number): boolean {
  return (
    a.left < b.left + b.width &&
    b.left < a.left + a.width &&
    a.top < b.top + labelH &&
    b.top < a.top + labelH
  );
}
