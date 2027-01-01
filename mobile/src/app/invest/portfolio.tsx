import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";

import {
  manwon,
  type PortfolioKind,
  profitRange,
  project,
  ProjectionChart,
  SliceBar,
  SliceDot,
  useInvest,
  EdgeBackOnly,
  PORTFOLIO_LABEL,
  portfolioParts,
  portfolioRule,
  textOf,
} from "@/features/invest";
import { screenPadding, space } from "@/shared/theme";
import { won } from "@/shared/lib/format";
import {
  ActionArea,
  AmountSheet,
  Band,
  Button,
  Chip,
  DetailRow,
  FieldButton,
  FormField,
  ListRow,
  Note,
  Row,
  ScreenHeader,
  SectionHeader,
  SectionMessage,
  Segmented,
  type SegmentItem,
  Snackbar,
  Stack,
  Summary,
  Text,
} from "@/shared/ui";

const KINDS: SegmentItem<PortfolioKind>[] = [
  { value: "stable", label: PORTFOLIO_LABEL.stable },
  { value: "balanced", label: PORTFOLIO_LABEL.balanced },
  { value: "growth", label: PORTFOLIO_LABEL.growth },
];

const YEARS = [3, 5, 10, 20];
const YEAR_ALL = Array.from({ length: 30 }, (_, i) => i + 1);

export default function PortfolioScreen() {
  const { plan, savePlan, content } = useInvest();
  const { portfolio } = plan;
  const [kind, setKind] = useState<PortfolioKind>(portfolio);
  const [years, setYears] = useState(10);
  const [monthly, setMonthly] = useState(200000);
  const [saved, setSaved] = useState(false);
  const [editing, setEditing] = useState(false);
  const [allYears, setAllYears] = useState(false);
  const rule = portfolioRule(content, kind);
  const model = {
    label: PORTFOLIO_LABEL[kind],
    parts: portfolioParts(rule.shares),
    low: rule.low,
    high: rule.high,
  };
  const series = project(monthly, years, model.low, model.high);

  return (
    <>
      <EdgeBackOnly />
      <ScreenHeader title="적립 시뮬레이션" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Summary
          label={`${years}년 뒤의 가정 결과`}
          value={`${manwon(series.low[years]).replace("만원", "")}~${manwon(series.high[years])}`}
          unit=""
          caption={`매달 ${manwon(monthly)} · 연 ${Math.round(model.low * 100)}~${Math.round(model.high * 100)}% 가정`}
        />
        <ProjectionChart series={series} labels={["지금", `${years}년 뒤`]} />
        <Text variant="caption1" color="inkMuted" style={styles.legend}>
          점선 = 넣은 원금 · 띠 = 가정한 결과 범위
        </Text>

        <DetailRow label="넣는 원금" value={`${won(series.principal[years])}원`} />
        <DetailRow
          label="가정으로 계산한 손익"
          value={profitRange(
            series.low[years] - series.principal[years],
            series.high[years] - series.principal[years],
          )}
          divider
        />
        <Stack style={styles.caution}>
          <SectionMessage
            title="수익을 보장하지 않는 계산이에요"
            description="세금 · 비용 · 물가는 빼고 계산했어요. 값이 내려간 해도 있을 수 있어요"
          />
        </Stack>

        <Band thin />

        <Stack gap="5xl" style={styles.form}>
          <FormField label="매달 넣는 돈">
            <FieldButton value={`${won(monthly)}원`} placeholder="0원" onPress={() => setEditing(true)} />
          </FormField>
          <FormField label="기간">
            <Row gap="md" style={styles.wrap}>
              {(allYears ? YEAR_ALL : [...new Set([...YEARS, years])].sort((x, y) => x - y)).map((y) => (
                <Chip key={y} label={`${y}년`} selected={y === years} onPress={() => setYears(y)} />
              ))}
              {allYears ? null : <Chip label="직접" onPress={() => setAllYears(true)} />}
            </Row>
          </FormField>
        </Stack>

        <Band thin />

        <Stack style={styles.parts}>
          <SectionHeader first title="어떻게 섞을까" />
          <Segmented items={KINDS} value={kind} onChange={setKind} />
          <Stack style={styles.bar}>
            <SliceBar
              slices={model.parts.map((p) => ({
                id: p.label,
                ratio: p.ratio,
                color: p.color,
              }))}
            />
          </Stack>
          {model.parts.map((p) => (
            <ListRow
              key={p.label}
              leading={<SliceDot color={p.color} />}
              title={p.label}
              value={`${p.ratio}%`}
            />
          ))}
        </Stack>

        <Note>
          {textOf(content, "portfolio.note")}
        </Note>
      </ScrollView>

      <AmountSheet
        visible={editing}
        title="매달 넣는 돈"
        value={monthly}
        onClose={() => setEditing(false)}
        onConfirm={(n) => {
          if (n > 0) setMonthly(n);
          setEditing(false);
        }}
      />

      <ActionArea>
        <Button
          label={`${model.label}을 내 기준으로`}
          onPress={() => {
            void savePlan({ portfolio: kind });
            setSaved(true);
          }}
        />
      </ActionArea>

      <Snackbar
        visible={saved}
        heading={`${model.label}을 내 기준으로 정했어요`}
        onDismiss={() => setSaved(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space["5xl"] },
  form: { paddingTop: space["4xl"], paddingBottom: space["5xl"] },
  legend: { paddingTop: space.md, paddingBottom: space.xl },
  caution: { paddingTop: space.xl, paddingBottom: space["4xl"] },
  wrap: { flexWrap: "wrap" },
  parts: { paddingBottom: space.md },
  bar: { paddingTop: space["4xl"], paddingBottom: space.md },
});
