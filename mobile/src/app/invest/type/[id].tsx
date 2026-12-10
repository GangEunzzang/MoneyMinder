import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import {
  EdgeBackOnly,
  manwon,
  MAX_SLICES,
  project,
  ProjectionChart,
  putSlice,
  RiskMeter,
  TypeIconBadge,
  useInvest,
  textOf,
} from "@/features/invest";
import { withParticle } from "@/shared/lib/format";
import { screenPadding, space, useColors } from "@/shared/theme";
import {
  Accordion,
  ActionArea,
  Band,
  Button,
  Chip,
  ContentBadge,
  DetailRow,
  EmptyState,
  Loading,
  Note,
  Row,
  ScreenHeader,
  SectionHeader,
  SectionMessage,
  SettingRow,
  Slider,
  Snackbar,
  Stack,
  Summary,
  Text,
} from "@/shared/ui";

const YEARS = [3, 5, 10, 20];
const YEAR_ALL = Array.from({ length: 30 }, (_, i) => i + 1);

function Bullets({ items }: { items: string[] }) {
  const c = useColors();

  return (
    <Stack gap="md">
      {items.map((item) => (
        <Row key={item} gap="md" style={styles.bullet}>
          <View style={[styles.dot, { backgroundColor: c.inkFaint }]} />
          <Text variant="label1Reading" color="inkSoft" style={styles.grow}>
            {item}
          </Text>
        </Row>
      ))}
    </Stack>
  );
}

export default function TypeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { plan, details, loadProduct, savePlan, content } = useInvest();
  const { allocation } = plan;
  const item = details[id];
  const [monthly, setMonthly] = useState(100000);
  const [years, setYears] = useState(10);
  const [allYears, setAllYears] = useState(false);
  const [notice, setNotice] = useState({ visible: false, full: false });

  useEffect(() => {
    void loadProduct(id);
  }, [id, loadProduct]);

  if (item === undefined) {
    return (
      <>
        <ScreenHeader title="투자 종류" />
        <Loading label="설명을 불러오고 있어요" />
      </>
    );
  }

  if (!item) {
    return (
      <>
        <ScreenHeader title="투자 종류" />
        <EmptyState
          title="찾는 종류가 없어요"
          body="목록에서 다시 골라 주세요"
        />
      </>
    );
  }

  const has = allocation.some((s) => s.id === item.id);
  const principalKept = item.facts.some((f) => f.label === "원금" && f.value.includes("보장"));
  const [low, high] = item.range ?? [0, 0];
  const series = project(monthly, years, low, high);
  const last = years;

  return (
    <>
      <EdgeBackOnly />
      <ScreenHeader title={item.name} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Stack gap="xl" style={styles.lead}>
          <TypeIconBadge icon={item.icon} />
          <Stack gap="xs">
            <Text variant="heading2" weight="bold" color="inkStrong">
              {item.name}
            </Text>
            <Text variant="label1Reading" color="inkSoft">
              {item.summary}
            </Text>
          </Stack>
          <Row gap="md" style={styles.tags}>
            <ContentBadge
              label={principalKept ? "원금 보장" : "원금 손실 가능"}
              tone={principalKept ? "positive" : "caution"}
            />
            <ContentBadge label={`묶이는 기간 · ${item.lock}`} tone="neutral" />
          </Row>
          {principalKept ? null : <RiskMeter grade={item.risk} />}
        </Stack>

        <Band />

        <SectionHeader first title="한눈에" />
        {item.facts.map((f, i) => (
          <DetailRow
            key={f.label}
            label={f.label}
            value={f.value}
            divider={i > 0}
          />
        ))}

        <Band thin />

        <SectionHeader first title="이럴 때 살펴봐요" />
        <Bullets items={item.good} />
        {item.caution.length > 0 ? (
          <>
            <SectionHeader title="알아둘 점" />
            <SectionMessage variant="cautionary" title={item.caution[0]} />
          </>
        ) : null}
        {item.caution.length > 1 ? (
          <Stack style={styles.more}>
            <Bullets items={item.caution.slice(1)} />
          </Stack>
        ) : null}

        {item.calc === "accumulate" ? (
          <>
            <Stack style={styles.gap} />
            <Band />
            <SectionHeader first title="매달 넣으면" />
            <Summary
              label={`월 ${manwon(monthly)} · ${years}년 뒤`}
              value={`${manwon(series.low[last]).replace("만원", "")}~${manwon(series.high[last])}`}
              unit=""
              caption={`넣은 돈 ${manwon(series.principal[last])}`}
            />
            <ProjectionChart
              series={series}
              labels={["지금", `${years}년 뒤`]}
            />
            <Stack gap="md" style={styles.controls}>
              <Slider
                value={monthly}
                min={50000}
                max={1000000}
                step={50000}
                onChange={setMonthly}
                accessibilityLabel="매달 넣는 금액"
              />
              <Row gap="md" style={styles.tags}>
                {(allYears ? YEAR_ALL : [...new Set([...YEARS, years])].sort((a, b) => a - b)).map((y) => (
                  <Chip
                    key={y}
                    label={`${y}년`}
                    selected={y === years}
                    onPress={() => setYears(y)}
                  />
                ))}
                {allYears ? null : <Chip label="직접" onPress={() => setAllYears(true)} />}
              </Row>
            </Stack>
            <Note>
              {`점선은 넣은 돈, 띠는 연 ${Math.round(low * 100)}~${Math.round(high * 100)}%로 가정한 범위예요.\n${textOf(content, "type.range.note")}`}
            </Note>
          </>
        ) : null}

        {item.calc === "refund" ? (
          <>
            <Stack style={styles.gap} />
            <Band thin />
            <SectionHeader
              first
              title="얼마나 돌려받을까"
              meta="계산하기"
              accent
              onPressMeta={() => router.push("/invest/refund")}
            />
            <Text variant="label1Reading" color="inkSoft">
              {textOf(content, "type.refund.example")}
            </Text>
          </>
        ) : null}

        <Stack style={styles.gap} />
        <Band thin />
        <SettingRow label="용어 풀이" value="원금 · 보수 · 분산" onPress={() => router.push("/invest/glossary")} />
        <SettingRow label="가정으로 계산해 보기" value="수익 보장 아님" onPress={() => router.push("/invest/portfolio")} />

        {item.faq.length > 0 ? (
          <>
            <Stack style={styles.gap} />
            <Band />
            <SectionHeader first title="자주 묻는 것" />
            {item.faq.map((f, i) => (
              <Accordion
                key={f.q}
                title={f.q}
                description={f.a}
                divider={i > 0}
              />
            ))}
          </>
        ) : null}

        <Note>{`${item.source}\n${textOf(content, "type.note")}`}</Note>
      </ScrollView>

      <ActionArea>
        <Button
          label={has ? "내 배분에 있어요" : "내 배분에 넣기"}
          disabled={has}
          onPress={() => {
            const next = putSlice(allocation, {
              id: item.id,
              label: item.name,
              amount: 0,
            });

            if (next) void savePlan({ allocation: next });
            setNotice({ visible: true, full: !next });
          }}
        />
      </ActionArea>

      <Snackbar
        visible={notice.visible}
        heading={
          notice.full
            ? "내 배분이 가득 찼어요"
            : `${withParticle(item.name, "을", "를")} 내 배분에 넣었어요`
        }
        description={
          notice.full
            ? `${MAX_SLICES}가지까지만 넣을 수 있어요`
            : "금액은 내 배분에서 정해요"
        }
        onDismiss={() => setNotice((n) => ({ ...n, visible: false }))}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space["5xl"] },
  lead: { paddingTop: space.xl, paddingBottom: space["4xl"] },
  bullet: { alignItems: "flex-start" },
  dot: {
    width: space.xs,
    height: space.xs,
    borderRadius: space.xs,
    marginTop: space.md,
  },
  grow: { flex: 1 },
  more: { paddingTop: space.xl },
  gap: { height: space["4xl"] },
  controls: { paddingTop: space["3xl"] },
  tags: { flexWrap: "wrap" },
});
