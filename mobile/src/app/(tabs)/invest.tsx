import { router } from "expo-router";
import { ScrollView, StyleSheet } from "react-native";

import {
  averageLabel,
  balance,
  eligibility,
  EMERGENCY_SLICE,
  emergencyProgress,
  manwon,
  room,
  SliceBar,
  sliceAmount,
  sliceColor,
  SliceDot,
  useInvest,
} from "@/features/invest";
import { percent, won, wonUnit } from "@/shared/lib/format";
import { screenPadding, space, useColors } from "@/shared/theme";
import {
  Band,
  ContentBadge,
  EmptyState,
  FAB,
  IconPiggy,
  ListRow,
  Loading,
  Note,
  NumText,
  ProgressBar,
  ProgressTracker,
  Row,
  ScreenHeader,
  SectionHeader,
  SectionMessage,
  SettingRow,
  Stack,
  Summary,
  Text,
  TextButton,
  type TrackerStep,
} from "@/shared/ui";

const ELIGIBILITY = {
  eligible: { label: "가입 조건에 맞아요", tone: "positive" },
  ineligible: { label: "조건에 맞지 않아요", tone: "negative" },
  needInput: { label: "조건 입력 필요", tone: "neutral" },
} as const;

function Caption({ children }: { children: string }) {
  return (
    <Text variant="label2" color="inkMuted">
      {children}
    </Text>
  );
}

export default function InvestScreen() {
  const c = useColors();
  const { plan, profile, surplus, products, policy, source } = useInvest();
  const { allocation, emergencyMonths, emergencySaved } = plan;

  if (!surplus) {
    return (
      <>
        <ScreenHeader variant="display" title="투자" />
        <Loading label="가계부에서 여유자금을 계산하고 있어요" />
      </>
    );
  }

  if (!surplus.enough) {
    return (
      <>
        <ScreenHeader variant="display" title="투자" />
        <EmptyState
          icon={<IconPiggy size={28} color={c.inkMuted} />}
          title="한 달만 기록하면 보여드려요"
          body={"수입과 지출이 한 달 넘게 쌓이면\n매달 남는 돈을 계산해요"}
          actionLabel="기록하러 가기"
          onAction={() => router.push("/add")}
        />
      </>
    );
  }

  const monthly = sliceAmount(allocation, EMERGENCY_SLICE);
  const { target, left, filled, monthsToFill } = emergencyProgress({
    expense: surplus.expense,
    months: emergencyMonths,
    saved: emergencySaved,
    monthly,
  });
  const { kind, amount, spendable } = balance(surplus.average);
  const unassigned = room(surplus.average, allocation).left;
  const joinable = ELIGIBILITY[eligibility(policy)];
  const buffered = surplus.expense > 0 && emergencySaved >= surplus.expense;
  const ratePercent = (rate: number) => Math.round(rate * 100);

  const steps: TrackerStep[] = [
    {
      id: "buffer",
      label: "한 달 생활비 모으기",
      state: buffered ? "done" : "active",
      trailing: <Caption>{manwon(surplus.expense)}</Caption>,
    },
    {
      id: "debt",
      label: "금리 높은 빚 갚기",
      state: buffered ? "done" : "todo",
      trailing: <Caption>직접 확인</Caption>,
    },
    {
      id: "emergency",
      label: `비상금 ${emergencyMonths}개월치 채우기`,
      state: filled ? "done" : buffered ? "active" : "todo",
      trailing: <Caption>{`${percent(emergencySaved, target)}%`}</Caption>,
      children: filled ? null : (
        <Stack gap="md">
          <ProgressBar
            value={target > 0 ? emergencySaved / target : 0}
            height={space.xs}
          />
          <Row between gap="xl">
            <NumText variant="label2" weight="bold">
              {wonUnit(emergencySaved)}
            </NumText>
            <NumText variant="label2" color="inkMuted">
              목표 {wonUnit(target)}
            </NumText>
          </Row>
          <Row>
            <TextButton
              label="비상금 정하기"
              onPress={() => router.push("/invest/emergency")}
            />
          </Row>
        </Stack>
      ),
    },
    {
      id: "policy",
      label: "정부가 보태 주는 상품",
      state: "todo",
      trailing: <ContentBadge label={joinable.label} tone={joinable.tone} />,
      children: (
        <Caption>
          {policy
            ? `${policy.name} · 넣은 돈의 ${ratePercent(policy.generalRate)}~${ratePercent(policy.preferredRate)}%를 정부가 더해요`
            : "조건이 맞으면 정부가 돈을 더해 주는 상품"}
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
  const done = steps.filter((s) => s.state === "done").length;

  return (
    <>
      <ScreenHeader variant="display" title="투자" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Summary
          label={kind === "deficit" ? "매달 모자라는 돈" : "매달 남는 돈"}
          value={won(amount)}
          color={kind === "deficit" ? "negative" : undefined}
          caption={`${averageLabel(surplus)} · 수입 ${won(surplus.income)} − 지출 ${won(surplus.expense)}`}
        >
          <Row gap="xl">
            {surplus.months.map((m) => (
              <Stack key={`${m.year}-${m.month}`} gap="xxs" style={styles.cell}>
                <Text variant="caption1" color="inkMuted">
                  {`${m.month}월`}
                </Text>
                <NumText variant="label1" weight="bold">
                  {won(m.surplus)}
                </NumText>
              </Stack>
            ))}
          </Row>
        </Summary>

        {spendable > 0 ? (
          <SectionMessage
            title={
              filled
                ? "비상금을 다 채웠어요"
                : `비상금 ${emergencyMonths}개월치까지 ${manwon(left)} 남았어요`
            }
            description={
              filled
                ? "다음 단계는 조건이 맞는 정부 지원 상품을 확인하는 거예요"
                : monthsToFill
                  ? `지금처럼 매달 ${manwon(monthly)}씩 넣으면 ${monthsToFill}개월 뒤 채워요`
                  : "매달 넣을 금액을 정해 보세요"
            }
          />
        ) : (
          <SectionMessage
            variant="cautionary"
            title="지출부터 살펴봐요"
            description={
              kind === "deficit"
                ? "수입보다 많이 쓰고 있어요. 남는 돈이 생기면 비상금부터 채워요"
                : "수입만큼 쓰고 있어요. 남는 돈이 생기면 비상금부터 채워요"
            }
          />
        )}

        <Stack style={styles.block}>
          <SectionHeader
            title="돈 굴리는 순서"
            meta={`${done}/${steps.length} 단계`}
          />
          <Stack style={styles.tracker}>
            <ProgressTracker steps={steps} />
          </Stack>
          <Note>
            위에서부터 채우는 걸 권하는 일반 원칙이에요. 사람마다 사정에 따라
            달라요.
          </Note>
        </Stack>

        <Band />

        <Stack style={styles.list}>
          <SectionHeader
            first
            title="내 배분"
            meta="바꾸기"
            accent
            onPressMeta={() => router.push("/invest/allocation")}
          />
          <SliceBar
            slices={[
              ...allocation.map((s, i) => ({
                id: s.id,
                ratio: s.amount,
                color: sliceColor(i),
              })),
              {
                id: "rest",
                ratio: unassigned,
                color: "fillStrong" as const,
              },
            ]}
          />
          {allocation.map((s, i) => (
            <ListRow
              key={s.id}
              leading={<SliceDot color={sliceColor(i)} />}
              title={s.label}
              value={wonUnit(s.amount)}
            />
          ))}
          <ListRow
            leading={<SliceDot color="fillStrong" />}
            title="정하지 않은 돈"
            value={wonUnit(unassigned)}
            dimmed
          />
        </Stack>

        <Band />

        <Stack style={styles.list}>
          <SectionHeader first title="알아보기" />
          <SettingRow
            label="투자 종류"
            value={`${products.length}가지`}
            onPress={() => router.push("/invest/types")}
          />
          <SettingRow
            label="절세 계좌 비교"
            onPress={() => router.push("/invest/compare")}
          />
          <SettingRow
            label="모으면 얼마가 될까"
            onPress={() => router.push("/invest/portfolio")}
          />
          <SettingRow
            label="연말정산 환급 계산"
            onPress={() => router.push("/invest/refund")}
          />
          <SettingRow
            label="시장 지표"
            onPress={() => router.push("/invest/market")}
          />
          <SettingRow
            label="내 조건"
            value={
              profile
                ? `만 ${profile.age}세 · 연 ${manwon(profile.salary)}`
                : "입력 전"
            }
            onPress={() => router.push("/invest/profile")}
          />
          <SettingRow
            label="용어 풀이"
            onPress={() => router.push("/invest/glossary")}
          />
        </Stack>

        <Note>
          {
            `${source === "server" ? "서버에 올라간 가계부" : "이 기기의 가계부"}로 계산했어요. 일반 정보이고 투자 권유가 아니에요.\n원금을 잃을 수 있고, 지난 수익률이 앞으로를 보장하지 않아요.`
          }
        </Note>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: screenPadding,
    paddingBottom: FAB + space["6xl"],
  },
  cell: { flex: 1 },
  block: { paddingBottom: space["4xl"] },
  tracker: { paddingTop: space.md },
  list: { paddingBottom: space.md },
});
