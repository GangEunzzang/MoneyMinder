import { router } from "expo-router";

import { percent, won, wonUnit } from "@/shared/lib/format";
import { space } from "@/shared/theme";
import {
  ContentBadge,
  NumText,
  ProgressBar,
  Row,
  Stack,
  Text,
  TextButton,
  type TrackerStep,
} from "@/shared/ui";

import { useReadiness } from "../application/readiness";
import { useInvest } from "../application/useInvest";
import { manwon } from "../model/calc";
import { EMERGENCY_SLICE, emergencyProgress, room, sliceAmount } from "../model/plan";
import { eligibility } from "../model/policy";
import { balance } from "../model/surplus";

const ELIGIBILITY = {
  eligible: { label: "가입 조건에 맞아요", tone: "positive" },
  ineligible: { label: "조건에 맞지 않아요", tone: "negative" },
  needInput: { label: "조건 입력 필요", tone: "neutral" },
} as const;

export function Caption({ children }: { children: string }) {
  return (
    <Text variant="label2" color="inkMuted">
      {children}
    </Text>
  );
}

/** 투자 탭 · 순서 화면 · 한 번에 설정하기가 같은 숫자와 단계를 보도록 한곳에서 계산한다. */
export function useInvestView() {
  const invest = useInvest();
  const { plan, surplus, policy } = invest;
  const { expenseChecked, debt } = useReadiness();

  if (!surplus || !surplus.enough) return { invest, ready: null } as const;

  const { allocation, emergencyMonths, emergencySaved } = plan;
  const monthly = sliceAmount(allocation, EMERGENCY_SLICE);
  const progress = emergencyProgress({
    expense: surplus.expense,
    months: emergencyMonths,
    saved: emergencySaved,
    monthly,
  });
  const { target, filled } = progress;
  const money = balance(surplus.average);
  const unassigned = room(surplus.average, allocation).left;
  const joinable = ELIGIBILITY[eligibility(policy)];
  const planned = emergencySaved > 0 || monthly > 0;
  const ratePercent = (rate: number) => Math.round(rate * 100);

  const checks = [expenseChecked, debt != null, planned];
  const readyCount = checks.filter(Boolean).length;

  const order: TrackerStep[] = [
    {
      id: "emergency",
      label: `비상금 ${emergencyMonths}개월치 채우기`,
      state: filled ? "done" : "active",
      trailing: <Caption>{`${percent(emergencySaved, target)}%`}</Caption>,
      children: filled ? null : (
        <Stack gap="md">
          <ProgressBar value={target > 0 ? emergencySaved / target : 0} height={space.xs} />
          <Row between gap="xl">
            <NumText variant="label2" weight="bold">
              {wonUnit(emergencySaved)}
            </NumText>
            <NumText variant="label2" color="inkMuted">
              목표 {wonUnit(target)}
            </NumText>
          </Row>
        </Stack>
      ),
      onPress: () => router.push("/invest/emergency"),
    },
    {
      id: "policy",
      label: "정부가 보태 주는 상품",
      state: filled ? "active" : "todo",
      trailing: <ContentBadge label={joinable.label} tone={joinable.tone} />,
      children: (
        <Caption>
          {policy
            ? `${policy.name} · 넣은 돈의 ${ratePercent(policy.generalRate)}~${ratePercent(policy.preferredRate)}%를 정부가 더해요`
            : "정부가 돈을 더해 주는 상품 · 조건이 맞을 때"}
        </Caption>
      ),
      onPress: () => router.push("/invest/policy"),
    },
    {
      id: "tax",
      label: "세금 돌려받는 계좌",
      state: "todo",
      children: <Caption>연금저축 · IRP · ISA</Caption>,
      onPress: () => router.push("/invest/compare"),
    },
    {
      id: "market",
      label: "지수에 나눠 투자",
      state: "todo",
      children: <Caption>5년 넘게 두어도 되는 돈으로</Caption>,
      onPress: () => router.push("/invest/type/etf-kr"),
    },
  ];
  const next = order.find((s) => s.state !== "done") ?? null;

  return {
    invest,
    ready: {
      surplus,
      monthly,
      progress,
      money,
      unassigned,
      planned,
      checks,
      readyCount,
      order,
      next,
      expenseChecked,
      debt,
      wonExpense: won(surplus.expense),
      manwonTarget: manwon(target),
    },
  } as const;
}

export function ReadyAction({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Row>
      <TextButton label={label} size="small" onPress={onPress} />
    </Row>
  );
}
