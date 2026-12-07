import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";

import {
  manwon,
  type PortfolioKind,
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
import {
  ActionArea,
  Band,
  Button,
  Chip,
  FormField,
  ListRow,
  Note,
  NumText,
  Row,
  ScreenHeader,
  SectionHeader,
  Segmented,
  type SegmentItem,
  Slider,
  Snackbar,
  Stack,
  Summary,
} from "@/shared/ui";

const KINDS: SegmentItem<PortfolioKind>[] = [
  { value: "stable", label: PORTFOLIO_LABEL.stable },
  { value: "balanced", label: PORTFOLIO_LABEL.balanced },
  { value: "growth", label: PORTFOLIO_LABEL.growth },
];

const YEARS = [3, 5, 10, 20];

export default function PortfolioScreen() {
  const { plan, savePlan, content } = useInvest();
  const { portfolio } = plan;
  const [kind, setKind] = useState<PortfolioKind>(portfolio);
  const [years, setYears] = useState(10);
  const [monthly, setMonthly] = useState(200000);
  const [saved, setSaved] = useState(false);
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
      <ScreenHeader title="모으면 얼마가 될까" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Summary
          label={`월 ${manwon(monthly)} · ${years}년 뒤`}
          value={`${manwon(series.low[years]).replace("만원", "")}~${manwon(series.high[years])}`}
          unit=""
          caption={`넣은 돈 ${manwon(series.principal[years])}`}
        />
        <ProjectionChart series={series} labels={["지금", `${years}년 뒤`]} />

        <Stack gap="5xl" style={styles.form}>
          <FormField
            label="매달 넣는 돈"
            trailing={
              <NumText variant="label1" weight="bold" color="brand">
                {manwon(monthly)}
              </NumText>
            }
          >
            <Slider
              value={monthly}
              min={50000}
              max={1000000}
              step={50000}
              onChange={setMonthly}
              accessibilityLabel="매달 넣는 돈"
            />
          </FormField>
          <FormField label="기간">
            <Row gap="md">
              {YEARS.map((y) => (
                <Chip
                  key={y}
                  label={`${y}년`}
                  selected={y === years}
                  onPress={() => setYears(y)}
                />
              ))}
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
          {`점선은 넣은 돈, 띠는 연 ${Math.round(model.low * 100)}~${Math.round(model.high * 100)}%로 가정한 범위예요.\n${textOf(content, "portfolio.note")}`}
        </Note>
      </ScrollView>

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
  parts: { paddingBottom: space.md },
  bar: { paddingTop: space["4xl"], paddingBottom: space.md },
});
