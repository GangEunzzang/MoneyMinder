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
  faqOf,
  textOf,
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
  const { profile, plan, policy, content } = useInvest();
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

  const say = (key: string) => textOf(content, `policy.${policy.code}.${key}`);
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
            subtitle={`만 ${policy.ageMin}~${policy.ageMax}세 · ${say("age.hint")}`}
            trailing={<Badge verdict={age} />}
          />
          <ListRow
            title="개인 소득"
            subtitle={`총급여 ${manwon(policy.incomeMax)} 이하`}
            trailing={<Badge verdict={income} />}
          />
          <ListRow
            title="가구 소득"
            subtitle={say("household.hint")}
            trailing={<Badge verdict={SELF} />}
          />
          {out ? (
            <Stack style={styles.message}>
              <SectionMessage
                variant="info"
                title={say("out.title")}
                description={say("out.body")}
              />
            </Stack>
          ) : null}
        </Stack>

        <Band thin />

        <Stack style={styles.list}>
          <SectionHeader first title="정부가 보태는 비율" />
          <ListRow
            title={`일반형 ${percentOf(policy.generalRate)}%`}
            subtitle={`총급여 ${manwon(policy.generalIncomeMax)} 이하 · ${say("general.hint")}`}
            trailing={
              general ? <ContentBadge label="내 유형" tone="positive" /> : null
            }
          />
          <ListRow
            title={`우대형 ${percentOf(policy.preferredRate)}%`}
            subtitle={`${say("preferred.hint")} · 총급여 ${manwon(policy.preferredIncomeMax)} 이하`}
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
            <DetailRow label="이자" value={say("interest")} divider />
            <DetailRow
              label="한도까지 넣으면 기여금"
              value={manwon(pay(policy.monthlyLimit))}
              divider
            />
          </Stack>
        </Stack>

        <Band />

        <SectionHeader first title="자주 묻는 것" />
        {faqOf(content, `policy.${policy.code}.faq`).map((f, i) => (
          <Accordion key={f.q} title={f.q} description={f.a} divider={i > 0} />
        ))}

        <Note>{`${koreanDate(policy.asOf)} 기준 · ${policy.source}\n${say("note")}`}</Note>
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
