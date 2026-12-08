import { labelBand, overlaps, placeChartLabels, type ChartLabelInput } from './chartLabels';

const H = 172;
const LABEL_H = 16;
const GAP = 8;
const BAND = labelBand(LABEL_H, GAP) + 5;
const WIDTH = 350;
const BUDGET = 1_200_000;

/** 차트와 같은 y 변환: 예산이 위(BAND), 0(또는 가장 낮은 값)이 아래(H - BAND). */
function yOf(v: number, lowest = 0) {
  return BAND + ((BUDGET - v) / (BUDGET - lowest)) * (H - BAND * 2);
}

function input(
  day: number,
  days: number,
  left: number,
  opts: { past?: boolean } = {},
): ChartLabelInput {
  const lowest = Math.min(0, left);
  const plan = BUDGET * (1 - day / days);

  return {
    width: WIDTH,
    dotX: 6 + (day / days) * (WIDTH - 12),
    actual: { y: yOf(left, lowest), value: left },
    plan: opts.past ? null : { y: yOf(plan, lowest), value: plan },
    labelW: 92,
    mergedW: 148,
    labelH: LABEL_H,
    gap: GAP,
  };
}

function inside(labels: ReturnType<typeof placeChartLabels>) {
  for (const l of labels) {
    expect(l.left).toBeGreaterThanOrEqual(0);
    expect(l.left + l.width).toBeLessThanOrEqual(WIDTH);
    expect(l.top).toBeGreaterThanOrEqual(0);
    expect(l.top + LABEL_H).toBeLessThanOrEqual(H);
  }
}

function noOverlap(labels: ReturnType<typeof placeChartLabels>) {
  for (let i = 0; i < labels.length; i += 1)
    for (let j = i + 1; j < labels.length; j += 1)
      expect(overlaps(labels[i], labels[j], LABEL_H)).toBe(false);
}

describe('placeChartLabels', () => {
  it('멀리 떨어지면 두 표시를 따로 둔다', () => {
    const l = placeChartLabels(input(8, 31, 441_000));
    expect(l.map((x) => x.kind)).toEqual(['today', 'plan']);
    noOverlap(l);
    inside(l);
  });

  it('가까워도(1.5만 차이) 하나는 위, 하나는 아래로 갈라 겹치지 않는다', () => {
    const plan = BUDGET * (1 - 8 / 31);
    const l = placeChartLabels(input(8, 31, plan - 15_000));
    expect(l).toHaveLength(2);
    const [today, planLabel] = l;
    expect(planLabel.top).toBeLessThan(today.top);
    noOverlap(l);
    inside(l);
  });

  it('1만 원보다 차이가 작으면 한 표시로 합친다', () => {
    const plan = BUDGET * (1 - 8 / 31);
    const l = placeChartLabels(input(8, 31, plan - 3_000));
    expect(l.map((x) => x.kind)).toEqual(['merged']);
    inside(l);
  });

  it('계획과 정확히 같아도 한 표시다', () => {
    const plan = BUDGET * (1 - 10 / 30);
    expect(placeChartLabels(input(10, 30, plan)).map((x) => x.kind)).toEqual(['merged']);
  });

  it('계획보다 덜 썼으면(실제가 위) 오늘 표시가 위로 간다', () => {
    const l = placeChartLabels(input(15, 30, 900_000));
    const today = l.find((x) => x.kind === 'today')!;
    const plan = l.find((x) => x.kind === 'plan')!;
    expect(today.top).toBeLessThan(plan.top);
    noOverlap(l);
    inside(l);
  });

  it('1일(왼쪽 끝, 맨 위)에도 차트 안에 들어온다', () => {
    const l = placeChartLabels(input(1, 31, 1_100_000));
    noOverlap(l);
    inside(l);
  });

  it('말일(오른쪽 끝)에도 차트 안에 들어온다', () => {
    const l = placeChartLabels(input(31, 31, 120_000));
    noOverlap(l);
    inside(l);
    const merged = placeChartLabels(input(31, 31, 5_000));
    inside(merged);
  });

  it('예산을 넘겨 0 아래로 내려가도 아래 표시가 잘리지 않는다', () => {
    const l = placeChartLabels(input(20, 31, -180_000));
    noOverlap(l);
    inside(l);
  });

  it('지난 달은 오늘 표시가 없다', () => {
    expect(placeChartLabels(input(30, 30, 300_000, { past: true }))).toEqual([]);
  });

  it('하루씩 지나며 가까워졌다 멀어져도 한 번도 겹치거나 잘리지 않는다', () => {
    for (let day = 1; day <= 31; day += 1) {
      const plan = BUDGET * (1 - day / 31);
      for (const delta of [
        -400_000, -60_000, -20_000, -12_000, -9_999, 0, 9_999, 12_000, 20_000, 60_000,
      ]) {
        const l = placeChartLabels(input(day, 31, plan + delta));
        noOverlap(l);
        inside(l);
      }
    }
  });
});
