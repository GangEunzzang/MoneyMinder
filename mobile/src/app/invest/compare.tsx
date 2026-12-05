import { router } from "expo-router";
import { ScrollView, StyleSheet } from "react-native";

import { manwon, PENSION, refund, useInvest } from "@/features/invest";
import { percent } from "@/shared/lib/format";
import { screenPadding, space } from "@/shared/theme";
import {
  Band,
  ListRow,
  Note,
  NumText,
  ProgressBar,
  Row,
  ScreenHeader,
  SectionHeader,
  SettingRow,
  Stack,
  Table,
  Text,
} from "@/shared/ui";

const HEAD = ["", "연금 계좌", "ISA"];

const ROWS = [
  ["혜택", "넣은 돈의 13.2~16.5% 환급", "수익 200만원까지 세금 없음"],
  ["연 한도", "900만원", "2,000만원"],
  ["묶이는 기간", "만 55세까지", "3년"],
  ["중간에 빼면", "16.5% 세금", "넣은 원금은 뺄 수 있어요"],
  ["누가", "소득이 있는 사람", "만 19세 이상"],
];

const PENSIONS = [
  {
    title: "연금저축",
    subtitle: "연 600만원까지 · 누구나 · 일부만 뺄 수 있어요",
    id: "pension",
  },
  {
    title: "IRP",
    subtitle: "연금저축과 합쳐 900만원 · 위험자산 70%까지",
    id: "irp",
  },
  {
    title: "ISA",
    subtitle: "서민형은 400만원까지 세금 없음 · 넘으면 9.9%",
    id: "isa",
  },
] as const;

export default function CompareScreen() {
  const { plan, profile } = useInvest();
  const { pensionPaid } = plan;
  const salary = profile?.salary ?? 0;
  const back = refund(pensionPaid, salary);
  const full = refund(PENSION.totalLimit, salary);

  return (
    <>
      <ScreenHeader title="절세 계좌 비교" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Stack gap="md" style={styles.lead}>
          <Text variant="headline2" weight="bold" color="inkStrong">
            빨리 쓸 돈이면 ISA, 노후까지 둘 돈이면 연금 계좌예요
          </Text>
          <Text variant="label1Reading" color="inkSoft">
            연금 계좌는 넣을 때 세금을 돌려받고, ISA 는 불어난 돈에 붙는 세금을
            줄여요.
          </Text>
        </Stack>

        <Table head={HEAD} rows={ROWS} firstWidth={100} />

        <Stack style={styles.gap} />
        <Band />

        <Stack style={styles.list}>
          <SectionHeader
            first
            title="올해 연금 계좌 한도"
            meta={`${percent(pensionPaid, PENSION.totalLimit)}%`}
          />
          <ProgressBar
            value={pensionPaid / PENSION.totalLimit}
            height={space.xs}
          />
          <Row between gap="xl" style={styles.numbers}>
            <NumText variant="label2" weight="bold">
              넣은 돈 {manwon(pensionPaid)}
            </NumText>
            <NumText variant="label2" color="inkMuted">
              남은 한도 {manwon(PENSION.totalLimit - pensionPaid)}
            </NumText>
          </Row>
          <ListRow
            title="지금까지 돌려받을 돈"
            subtitle={
              profile
                ? `공제율 ${(back.rate * 100).toFixed(1)}%`
                : "내 조건을 넣으면 정확해져요"
            }
            value={manwon(back.amount)}
          />
          <ListRow
            title="한도까지 채우면"
            subtitle="12월 31일까지 넣은 돈만 올해 몫이에요"
            value={manwon(full.amount)}
          />
          <SettingRow
            label="연말정산 환급 계산"
            onPress={() => router.push("/invest/refund")}
          />
        </Stack>

        <Band />

        <Stack style={styles.list}>
          <SectionHeader first title="하나씩 보기" />
          {PENSIONS.map((p) => (
            <ListRow
              key={p.id}
              title={p.title}
              subtitle={p.subtitle}
              onPress={() => router.push(`/invest/type/${p.id}`)}
            />
          ))}
        </Stack>

        <Note>
          {
            "2026년 12월 6일 기준 · 국세청 · 조세특례제한법\n다른 금융회사에 넣은 돈은 직접 적어야 반영돼요. 세법이 바뀌면 달라질 수 있어요."
          }
        </Note>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space["6xl"] },
  lead: { paddingTop: space.xl, paddingBottom: space["4xl"] },
  gap: { height: space["4xl"] },
  list: { paddingBottom: space.md },
  numbers: { paddingTop: space.md, paddingBottom: space.md },
});
