import { type Href, router } from "expo-router";
import { type ReactNode, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import {
  averageLabel,
  Caption,
  manwon,
  ReadyAction,
  textOf,
  useInvest,
  useInvestView,
  useReadiness,
} from "@/features/invest";
import { won } from "@/shared/lib/format";
import { radius, screenPadding, space, useColors } from "@/shared/theme";
import {
  Band,
  BottomSheet,
  Button,
  IconBook,
  IconChart,
  IconChartFill,
  IconChartLine,
  IconChevronRight,
  IconColumn,
  IconDocument,
  IconPerson,
  IconReceipt,
  IconWallet,
  ListRow,
  Loading,
  Note,
  ProgressBar,
  ProgressTracker,
  Row,
  ScreenHeader,
  SectionHeader,
  SectionMessage,
  SettingRow,
  SheetOption,
  Stack,
  Summary,
  Text,
  type TrackerStep,
} from "@/shared/ui";


function ToolRow({
  icon,
  title,
  subtitle,
  value,
  to,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  value?: string;
  to: Href;
}) {
  const c = useColors();

  return (
    <ListRow
      leading={<View style={[styles.glyph, { backgroundColor: c.brandSoft }]}>{icon}</View>}
      title={title}
      subtitle={subtitle}
      value={value}
      trailing={<IconChevronRight size={16} color={c.inkFaint} />}
      onPress={() => router.push(to)}
    />
  );
}

/** 기록 없이도 볼 수 있는 투자 정보 · 계산기. 남는 돈이 있어야 하는 줄만 기록이 쌓인 뒤 보인다. */
function Tools({ unassigned }: { unassigned: number | null }) {
  const c = useColors();
  const { profile, products, content } = useInvest();

  return (
    <Stack style={styles.list}>
      <SectionHeader first title="여유자금 계획" />
      {unassigned == null ? null : (
        <ToolRow icon={<IconWallet size={20} color={c.brand} />} title="내 배분" subtitle={`아직 나누지 않은 돈 ${manwon(unassigned)}`} to="/invest/allocation" />
      )}
      <ToolRow icon={<IconDocument size={20} color={c.brand} />} title="정부 지원 상품" subtitle="내 조건과 모집 기간 확인" to="/invest/policy" />
      <ToolRow icon={<IconColumn size={20} color={c.brand} />} title="절세 계좌 비교" subtitle="계좌마다 다른 조건과 제약" to="/invest/compare" />
      <ToolRow
        icon={<IconChart size={20} color={c.brand} />}
        title="투자 종류"
        subtitle="목적 · 위험 · 기간으로 알아보기"
        value={`${products.filter((p) => content.groups.some((g) => g.id === p.group)).length}가지`}
        to="/invest/types"
      />
      <ToolRow icon={<IconChartLine size={20} color={c.brand} />} title="적립 시뮬레이션" subtitle="가정에 따른 예상 결과" to="/invest/portfolio" />
      <ToolRow icon={<IconReceipt size={20} color={c.brand} />} title="연말정산 환급 계산" subtitle="실제 환급액과 구별한 예상 공제" to="/invest/refund" />
      <ToolRow icon={<IconChartFill size={20} color={c.brand} />} title="시장 지표" subtitle="기준 시각과 함께 보기" to="/invest/market" />
      <ToolRow
        icon={<IconPerson size={20} color={c.brand} />}
        title="내 조건"
        subtitle={profile ? `만 ${profile.age}세 · 연 ${manwon(profile.salary)}` : "상품 조건을 확인할 때만 사용"}
        to="/invest/profile"
      />
      <ToolRow icon={<IconBook size={20} color={c.brand} />} title="용어 풀이" subtitle="모르는 말부터 찾아보기" to="/invest/glossary" />
      {unassigned == null ? null : (
        <SettingRow label="돈 굴리는 순서 전체 보기" onPress={() => router.push("/invest/order")} />
      )}
    </Stack>
  );
}

export default function InvestScreen() {
  const c = useColors();
  const [debtOpen, setDebtOpen] = useState(false);
  const { checkExpense, setDebt } = useReadiness();
  const { invest, ready } = useInvestView();
  const { plan, surplus, source, content } = invest;

  if (!surplus) {
    return (
      <>
        <ScreenHeader variant="display" title="투자" />
        <Loading label="가계부에서 여유자금을 계산하고 있어요" />
      </>
    );
  }

  if (!ready) {
    return (
      <>
        <ScreenHeader variant="display" title="투자" />
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Stack style={styles.wait}>
            <SectionMessage
              title={`매달 남는 돈은 ${(new Date().getMonth() + 1) % 12 + 1}월 1일부터 계산해요`}
              description="끝난 달의 수입 · 지출 기록으로 계산해요 · 아래 투자 정보와 계산기는 지금 볼 수 있어요"
            />
          </Stack>
          <Tools unassigned={null} />
          <Note>{textOf(content, "home.note")}</Note>
        </ScrollView>
      </>
    );
  }

  const { money, readyCount, debt, expenseChecked, planned, next, unassigned } = ready;
  const allReady = readyCount === 3;

  const readySteps: TrackerStep[] = [
    {
      id: "expense",
      label: "생활비 확인",
      state: expenseChecked ? "done" : "active",
      children: (
        <Stack gap="xs">
          <Caption>{`${averageLabel(surplus)} 지출 ${ready.wonExpense}원`}</Caption>
          {expenseChecked ? null : <ReadyAction label="맞아요" onPress={checkExpense} />}
        </Stack>
      ),
    },
    {
      id: "debt",
      label: "빚과 필수 지출 확인",
      state: debt ? "done" : expenseChecked ? "active" : "todo",
      children: (
        <Stack gap="xs">
          <Caption>
            {debt == null ? "아직 확인하지 않았어요" : debt === "none" ? "갚을 빚이 없어요" : "이자 높은 빚부터 갚아요"}
          </Caption>
          <ReadyAction label={debt == null ? "직접 확인" : "바꾸기"} onPress={() => setDebtOpen(true)} />
        </Stack>
      ),
    },
    {
      id: "emergency",
      label: "비상금 목표 정하기",
      state: planned ? "done" : debt ? "active" : "todo",
      children: (
        <Stack gap="xs">
          <Caption>
            {planned
              ? `목표 ${ready.manwonTarget} · 모은 돈 ${manwon(plan.emergencySaved)}`
              : "아직 정하지 않았어요"}
          </Caption>
          <ReadyAction
            label={planned ? "바꾸기" : "정하기"}
            onPress={() => router.push("/invest/emergency")}
          />
        </Stack>
      ),
    },
  ];

  const setupCard = allReady ? null : (
    <Stack gap="xl" style={[styles.setup, { backgroundColor: c.brandSoft }]}>
      <Row between>
        <Text variant="body1" weight="bold">
          투자 준비
        </Text>
        <Text variant="label1" weight="bold" color="brand">
          {`${readyCount}/3`}
        </Text>
      </Row>
      <ProgressBar value={readyCount / 3} height={space.xs} />
      <Text variant="label2" color="inkSoft">
        생활비 · 빚 · 비상금을 차례로 확인해요 · 1분이면 돼요
      </Text>
      <Button label={readyCount === 0 ? "한 번에 설정하기" : "이어서 설정하기"} onPress={() => router.push("/invest/setup")} />
    </Stack>
  );

  const readiness = (
    <Stack style={styles.block}>
      <SectionHeader title="준비 상태 확인" meta={`${readyCount}/3`} />
      <Stack style={styles.tracker}>
        <ProgressTracker steps={readySteps} />
      </Stack>
    </Stack>
  );

  const nextCard = next ? (
    <Stack style={styles.block}>
      <SectionHeader title="다음 단계" meta="전체 순서" accent onPressMeta={() => router.push("/invest/order")} />
      <ProgressTracker steps={[{ ...next, state: "active" }]} />
    </Stack>
  ) : null;

  return (
    <>
      <ScreenHeader variant="display" title="투자" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Summary
          label={money.kind === "deficit" ? "가계부상 매달 모자라는 돈" : "가계부상 매달 남는 돈"}
          value={won(money.amount)}
          color={money.kind === "deficit" ? "negative" : undefined}
          caption={`${averageLabel(surplus)} 수입 − 지출 · 실제 계좌 잔액과 달라요`}
        />

        {money.spendable > 0 ? null : (
          <SectionMessage
            variant="cautionary"
            title="지출부터 살펴봐요"
            description={
              money.kind === "deficit"
                ? "수입보다 많이 쓰고 있어요. 남는 돈은 비상금부터 채워요"
                : "수입만큼 쓰고 있어요. 남는 돈은 비상금부터 채워요"
            }
          />
        )}

        {setupCard}
        {readiness}
        {allReady ? nextCard : null}

        <Band />

        <Tools unassigned={unassigned} />

        <Note>
          {`${source === "server" ? "서버에 올라간 가계부" : "이 기기의 가계부"}로 계산했어요. ${textOf(content, "home.note")}`}
        </Note>
      </ScrollView>

      <BottomSheet visible={debtOpen} title="갚을 빚이 있나요?" onClose={() => setDebtOpen(false)}>
        <SheetOption
          label="없어요"
          selected={debt === "none"}
          onPress={() => {
            setDebt("none");
            setDebtOpen(false);
          }}
        />
        <SheetOption
          label="있어요"
          value="카드론 · 현금서비스 · 마이너스통장"
          selected={debt === "has"}
          onPress={() => {
            setDebt("has");
            setDebtOpen(false);
          }}
        />
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: screenPadding,
    paddingBottom: space["6xl"],
  },
  block: { paddingBottom: space["4xl"] },
  tracker: { paddingTop: space.md },
  list: { paddingBottom: space.md },
  wait: { paddingTop: space.md, paddingBottom: space["4xl"] },
  setup: { marginTop: space["3xl"], padding: space["3xl"], borderRadius: radius.card },
  glyph: { width: 40, height: 40, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
});
