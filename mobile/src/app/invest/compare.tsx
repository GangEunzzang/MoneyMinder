import { router } from "expo-router";
import { type ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { koreanDate, manwon, pensionRules, refund, textOf, useInvest } from "@/features/invest";
import { radius, screenPadding, space, useColors } from "@/shared/theme";
import {
  Band,
  DetailRow,
  IconBook,
  IconPerson,
  IconReceipt,
  ListRow,
  IconChevronRight,
  Note,
  ScreenHeader,
  SectionHeader,
  SectionMessage,
  Stack,
  Table,
} from "@/shared/ui";

const HEAD = ["", "연금저축", "IRP", "ISA"];

const ROWS = [
  ["목적", "노후 준비", "노후 · 퇴직금", "3년 넘게 굴릴 목돈"],
  ["혜택", "넣은 돈의 13.2~16.5% 환급", "연금저축과 합쳐 900만원까지 환급", "수익 200만원까지 비과세"],
  ["연 한도", "연금 계좌 합쳐 1,800만원", "연금 계좌 합쳐 1,800만원", "2,000만원"],
  ["기간", "만 55세까지", "만 55세까지", "3년"],
  ["중도 인출", "16.5% 세금", "정해진 사유 아니면 해지", "넣은 원금은 뺄 수 있어요"],
];

const PICKS = [
  { title: "연금저축", id: "pension" },
  { title: "IRP", id: "irp" },
  { title: "ISA", id: "isa" },
] as const;

function Glyph({ children }: { children: ReactNode }) {
  const c = useColors();

  return <View style={[styles.glyph, { backgroundColor: c.brandSoft }]}>{children}</View>;
}

export default function CompareScreen() {
  const c = useColors();
  const { plan, profile, content, refundBand } = useInvest();
  const rules = pensionRules(content);
  const salary = profile?.salary ?? (refundBand === "high" ? rules.incomeLine + 1 : 0);
  const back = refund(plan.pensionPaid, salary, rules);
  const chevron = <IconChevronRight size={16} color={c.inkFaint} />;

  return (
    <>
      <ScreenHeader title="절세 계좌 비교" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack style={styles.lead}>
          <SectionMessage title="계좌마다 목적이 달라요" description="넣을 때 · 뺄 때 · 세금 조건을 같은 줄에서 비교해요" />
        </Stack>

        <Table head={HEAD} rows={ROWS} firstWidth={64} dense />

        <Stack style={styles.gap} />
        <Band />

        <Stack style={styles.list}>
          <SectionHeader first title="내 조건으로 확인" />
          <DetailRow label="올해 남은 한도" value={manwon(Math.max(0, rules.totalLimit - plan.pensionPaid))} />
          <ListRow
            leading={<Glyph><IconPerson size={20} color={c.brand} /></Glyph>}
            title="내 조건 입력"
            subtitle={profile ? `만 ${profile.age}세 · 연 ${manwon(profile.salary)}` : "나이 · 소득만 넣으면 돼요"}
            trailing={chevron}
            onPress={() => router.push("/invest/profile")}
          />
          <ListRow
            leading={<Glyph><IconReceipt size={20} color={c.brand} /></Glyph>}
            title="연말정산 환급 계산"
            subtitle={`올해 넣은 돈 ${manwon(plan.pensionPaid)} · 돌려받을 돈 ${manwon(back.amount)}`}
            trailing={chevron}
            onPress={() => router.push("/invest/refund")}
          />
          <ListRow
            leading={<Glyph><IconBook size={20} color={c.brand} /></Glyph>}
            title="계좌 용어 알아보기"
            subtitle="세액공제 · 비과세 · 분리과세"
            trailing={chevron}
            onPress={() => router.push("/invest/glossary")}
          />
        </Stack>

        <Band />

        <Stack style={styles.list}>
          <SectionHeader first title="하나씩 보기" />
          {PICKS.map((p) => (
            <ListRow
              key={p.id}
              title={p.title}
              subtitle={textOf(content, `compare.pick.${p.id}`)}
              trailing={chevron}
              onPress={() => router.push(`/invest/type/${p.id}`)}
            />
          ))}
        </Stack>

        <Note>{`${koreanDate(rules.asOf)} 기준 · 세부 한도와 가입 자격은 가입할 때 금융회사 안내로 확인해 주세요`}</Note>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space["6xl"] },
  lead: { paddingTop: space.xl, paddingBottom: space["3xl"] },
  gap: { height: space["4xl"] },
  list: { paddingBottom: space.md },
  glyph: { width: 40, height: 40, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
});
