import { router } from "expo-router";
import { ScrollView, StyleSheet } from "react-native";

import {
  koreanDate,
  manwon,
  pensionRules,
  refund,
  textOf,
  useInvest,
} from "@/features/invest";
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
  ["혜택", "benefit"],
  ["연 한도", "limit"],
  ["묶이는 기간", "lock"],
  ["중간에 빼면", "withdraw"],
  ["누가", "who"],
];

const PICKS = [
  { title: "연금저축", id: "pension" },
  { title: "IRP", id: "irp" },
  { title: "ISA", id: "isa" },
] as const;

export default function CompareScreen() {
  const { plan, profile, content } = useInvest();
  const { pensionPaid } = plan;
  const rules = pensionRules(content);
  const salary = profile?.salary ?? 0;
  const back = refund(pensionPaid, salary, rules);
  const full = refund(rules.totalLimit, salary, rules);
  const rows = ROWS.map(([label, key]) => [
    label,
    textOf(content, `compare.${key}.pension`),
    textOf(content, `compare.${key}.isa`),
  ]);

  return (
    <>
      <ScreenHeader title="절세 계좌 비교" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Stack gap="md" style={styles.lead}>
          <Text variant="headline2" weight="bold" color="inkStrong">
            {textOf(content, "compare.lead.title")}
          </Text>
          <Text variant="label1Reading" color="inkSoft">
            {textOf(content, "compare.lead.body")}
          </Text>
        </Stack>

        <Table head={HEAD} rows={rows} firstWidth={100} />

        <Stack style={styles.gap} />
        <Band />

        <Stack style={styles.list}>
          <SectionHeader
            first
            title="올해 연금 계좌 한도"
            meta={`${percent(pensionPaid, rules.totalLimit)}%`}
          />
          <ProgressBar
            value={pensionPaid / rules.totalLimit}
            height={space.xs}
          />
          <Row between gap="xl" style={styles.numbers}>
            <NumText variant="label2" weight="bold">
              넣은 돈 {manwon(pensionPaid)}
            </NumText>
            <NumText variant="label2" color="inkMuted">
              남은 한도 {manwon(rules.totalLimit - pensionPaid)}
            </NumText>
          </Row>
          <ListRow
            title="지금까지 돌려받을 돈"
            subtitle={
              profile
                ? `공제율 ${(back.rate * 100).toFixed(1)}%`
                : "내 조건을 넣어 주세요 · 결과가 정확해져요"
            }
            value={manwon(back.amount)}
          />
          <ListRow
            title="한도까지 채우면"
            subtitle={textOf(content, "compare.full.hint")}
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
          {PICKS.map((p) => (
            <ListRow
              key={p.id}
              title={p.title}
              subtitle={textOf(content, `compare.pick.${p.id}`)}
              onPress={() => router.push(`/invest/type/${p.id}`)}
            />
          ))}
        </Stack>

        <Note>
          {`${koreanDate(rules.asOf)} 기준 · ${textOf(content, "compare.source")}\n${textOf(content, "compare.note")}`}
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
