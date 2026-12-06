import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";

import {
  contribution,
  EdgeBackOnly,
  koreanDate,
  manwon,
  POLICY_CODE,
  sliceAmount,
  useInvest,
  type Verdict as Judged,
} from "@/features/invest";
import { won } from "@/shared/lib/format";
import { screenPadding, space } from "@/shared/theme";
import {
  Accordion,
  ActionArea,
  Band,
  Button,
  ContentBadge,
  DetailRow,
  FormField,
  ListRow,
  Loading,
  Note,
  NumText,
  ScreenHeader,
  SectionHeader,
  SectionMessage,
  Slider,
  Stack,
  Summary,
} from "@/shared/ui";

type Verdict = { label: string; tone: "positive" | "negative" | "neutral" };

const NEED: Verdict = { label: "입력 필요", tone: "neutral" };
const SELF: Verdict = { label: "직접 확인", tone: "neutral" };

function Badge({ verdict }: { verdict: Verdict }) {
  return <ContentBadge label={verdict.label} tone={verdict.tone} />;
}

function badge(judged: Judged, label: string): Verdict {
  if (judged === "needInput") return NEED;
  if (judged === "selfCheck") return SELF;

  return { label, tone: judged === "met" ? "positive" : "negative" };
}

export default function PolicyScreen() {
  const { profile, plan, policy } = useInvest();
  const [monthly, setMonthly] = useState(
    sliceAmount(plan.allocation, POLICY_CODE) || 300000,
  );

  if (!policy) {
    return (
      <>
        <ScreenHeader title="정부 지원" />
        <Loading label="가입 조건을 확인하고 있어요" />
      </>
    );
  }

  const out = policy.type === "ineligible";
  const prefer = policy.type === "preferred";
  const general = policy.type === "general";
  const rate = policy.rate;
  const percentOf = (r: number) => Math.round(r * 100);
  const kind = out
    ? "가입 조건에 맞지 않아요"
    : prefer
      ? `우대형 ${percentOf(policy.preferredRate)}%`
      : policy.type === "unknown"
        ? `일반형 ${percentOf(policy.generalRate)}% 기준 · 조건 입력 전`
        : rate > 0
          ? `일반형 ${percentOf(policy.generalRate)}%`
          : "기여금 없음 · 비과세만";
  const years = policy.months / 12;
  const pay = (m: number) => contribution(m, policy.months, rate);

  const age = badge(policy.age, profile ? `만 ${profile.age}세` : "");
  const income = badge(
    policy.income,
    profile ? `연 ${manwon(profile.salary)}` : "",
  );

  return (
    <>
      <EdgeBackOnly />
      <ScreenHeader title={policy.name} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Summary
          label={`${years}년 뒤 정부가 보태는 돈`}
          value={won(pay(monthly))}
          caption={`월 ${manwon(monthly)} · ${policy.months}개월 · ${kind}`}
        />

        {policy.recruiting ? (
          <SectionMessage
            variant="positive"
            title="지금 모집하고 있어요"
            description={policy.roundNote}
          />
        ) : (
          <SectionMessage
            variant="cautionary"
            title="지금은 모집 기간이 아니에요"
            description={policy.roundNote}
          />
        )}

        <Stack style={styles.list}>
          <SectionHeader
            title="가입 조건"
            meta={profile ? "내 조건 바꾸기" : "내 조건 넣기"}
            accent
            onPressMeta={() => router.push("/invest/profile")}
          />
          <ListRow
            title="나이"
            subtitle={`만 ${policy.ageMin}~${policy.ageMax}세 · 병역 기간은 빼고 세요`}
            trailing={<Badge verdict={age} />}
          />
          <ListRow
            title="개인 소득"
            subtitle={`총급여 ${manwon(policy.incomeMax)} 이하`}
            trailing={<Badge verdict={income} />}
          />
          <ListRow
            title="가구 소득"
            subtitle="중위소득 200% 이하 · 맞벌이 2인 250%"
            trailing={<Badge verdict={SELF} />}
          />
          {out ? (
            <Stack style={styles.message}>
              <SectionMessage
                variant="info"
                title="조건에 맞지 않아도 다른 길이 있어요"
                description="연금저축 · ISA 는 나이와 소득 제한이 거의 없어요. 절세 계좌 비교에서 볼 수 있어요."
              />
            </Stack>
          ) : null}
        </Stack>

        <Band />

        <Stack style={styles.list}>
          <SectionHeader first title="정부가 보태는 비율" />
          <ListRow
            title={`일반형 ${percentOf(policy.generalRate)}%`}
            subtitle={`총급여 ${manwon(policy.generalIncomeMax)} 이하 · 연매출 3억원 이하 소상공인`}
            trailing={
              general ? (
                <ContentBadge label="내 유형" tone="positive" />
              ) : null
            }
          />
          <ListRow
            title={`우대형 ${percentOf(policy.preferredRate)}%`}
            subtitle={`중소기업 새 재직자 · 총급여 ${manwon(policy.preferredIncomeMax)} 이하`}
            trailing={
              prefer ? <ContentBadge label="내 유형" tone="positive" /> : null
            }
          />
          <ListRow
            title="기여금 없음"
            subtitle={`총급여 ${manwon(policy.generalIncomeMax)} 초과 ~ ${manwon(policy.incomeMax)} · 비과세만`}
          />
        </Stack>

        <Band />

        <Stack gap="xl" style={styles.list}>
          <SectionHeader first title="매달 얼마씩 넣을까" />
          <FormField
            label="월 납입액"
            trailing={
              <NumText variant="label1" weight="bold" color="brand">
                {manwon(monthly)}
              </NumText>
            }
          >
            <Slider
              value={monthly}
              min={50000}
              max={policy.monthlyLimit}
              step={50000}
              onChange={setMonthly}
              accessibilityLabel="월 납입액"
            />
          </FormField>
          <Stack>
            <DetailRow
              label={`${years}년 동안 넣는 돈`}
              value={manwon(monthly * policy.months)}
            />
            <DetailRow
              label="정부 기여금"
              value={manwon(pay(monthly))}
              divider
            />
            <DetailRow
              label="이자"
              value="은행마다 달라요 · 세금 없음"
              divider
            />
            <DetailRow
              label="한도까지 넣으면 기여금"
              value={manwon(pay(policy.monthlyLimit))}
              divider
            />
          </Stack>
        </Stack>

        <Band />

        <SectionHeader first title="자주 묻는 것" />
        <Accordion
          title="청년도약계좌가 있는데 갈아탈 수 있나요?"
          description="둘을 함께 가질 수는 없어요. 미래적금 승인을 받고 계좌를 연 뒤 도약계좌를 특별중도해지하면 그동안의 기여금과 비과세는 유지돼요. 5년 만기를 다 채운 사람은 가입할 수 없어요."
        />
        <Accordion
          divider
          title="2027년에 달라지는 게 있나요?"
          description="12월 2일 통과된 예산에서 우대형이 12%에서 15%로 오르고 대상이 넓어진다고 보도됐어요. 정부 공고가 나오면 반영할게요."
        />
        <Accordion
          divider
          title="어디서 가입하나요?"
          description="기업 · 농협 · 신한 · 우리 · 하나 · 국민 · iM · 부산 · 경남 · 광주 · 전북 · 수협 · 카카오뱅크 · 우체국 앱에서 모집 기간에 신청해요. 심사는 서민금융진흥원이 해요."
        />

        <Note>{`${koreanDate(policy.asOf)} 기준 · ${policy.source}\n1 · 2차 모집 기준이에요. 일반 정보이고 가입 권유가 아니에요.`}</Note>
      </ScrollView>

      <ActionArea>
        <Button
          label={profile ? "절세 계좌도 보기" : "내 조건 넣고 확인하기"}
          onPress={() =>
            router.push(profile ? "/invest/compare" : "/invest/profile")
          }
        />
      </ActionArea>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space["5xl"] },
  list: { paddingBottom: space.md },
  message: { paddingTop: space.md, paddingBottom: space.md },
});
