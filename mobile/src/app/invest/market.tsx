import { type ReactNode, useEffect } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { koreanDate, textOf, useInvest } from "@/features/invest";
import { DEMO } from "@/shared/lib/api";
import { radius, screenPadding, space, useColors } from "@/shared/theme";
import {
  Accordion,
  Band,
  IconBank,
  IconChartLine,
  IconCoinsFill,
  IconDiamond,
  IconGlobe,
  IconPiggy,
  ListRow,
  Loading,
  Note,
  NumText,
  ScreenHeader,
  SectionHeader,
  Stack,
  Text,
} from "@/shared/ui";

type Kind = "fx" | "index" | "coin" | "gold";

const PLACEHOLDERS: { name: string; kind: Kind }[] = [
  { name: "원/달러 환율", kind: "fx" },
  { name: "코스피", kind: "index" },
  { name: "나스닥", kind: "index" },
];

function kindOf(group: string, name: string): Kind {
  if (group.includes("환율") || name.includes("달러")) return "fx";
  if (name.includes("비트") || group.includes("가상")) return "coin";
  if (name.includes("금")) return "gold";

  return "index";
}

function QuoteIcon({ kind }: { kind: Kind }) {
  const c = useColors();
  const Icon = kind === "fx" ? IconGlobe : kind === "coin" ? IconCoinsFill : kind === "gold" ? IconDiamond : IconChartLine;

  return (
    <Glyph>
      <Icon size={20} color={c.brand} />
    </Glyph>
  );
}

function Glyph({ children }: { children: ReactNode }) {
  const c = useColors();

  return <View style={[styles.glyph, { backgroundColor: c.brandSoft }]}>{children}</View>;
}

export default function MarketScreen() {
  const c = useColors();
  const { market, loadMarket, content } = useInvest();

  useEffect(() => {
    void loadMarket();
  }, [loadMarket]);

  if (!market) {
    return (
      <>
        <ScreenHeader title="시장 지표" />
        <Loading label="지표를 불러오고 있어요" />
      </>
    );
  }

  const sources = [...new Set(market.quotes.map((q) => q.source).filter((v): v is string => !!v))];

  return (
    <>
      <ScreenHeader title="시장 지표" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <SectionHeader first title="금리" />
        {market.rates.map((r, i) => (
          <ListRow
            key={r.code}
            leading={<Glyph>{i === 0 ? <IconBank size={20} color={c.brand} /> : <IconPiggy size={20} color={c.brand} />}</Glyph>}
            title={r.label}
            subtitle={`${koreanDate(r.asOf)} 발표`}
            value={`${r.value.toFixed(2)}%`}
          />
        ))}

        <Stack style={styles.gap} />
        <Band thin />

        <SectionHeader first title="환율 · 지수" />
        {market.quotes.length === 0 ? (
          <Stack style={styles.list}>
            {PLACEHOLDERS.map((p) => (
              <ListRow
                key={p.name}
                leading={<QuoteIcon kind={p.kind} />}
                title={p.name}
                subtitle={DEMO ? "웹 데모라 시세를 불러오지 않아요" : "지금 불러오지 못했어요 · 잠시 뒤 다시"}
                value="—"
                valueColor="inkFaint"
              />
            ))}
          </Stack>
        ) : (
          <Stack style={styles.list}>
            {market.quotes.map((q) => {
              const up = q.changePercent >= 0;
              // 국내 관례: 오르면 빨강, 내리면 파랑. 색만으로 가르지 않게 화살표를 같이 쓴다.
              const tone = up ? "negative" : "brand";

              return (
                <ListRow
                  key={q.code}
                  leading={<QuoteIcon kind={kindOf(q.group, q.name)} />}
                  title={q.name}
                  subtitle={q.asOf ? `${q.group} · ${koreanDate(q.asOf)}` : q.group}
                  trailing={
                    <Stack gap="xxs" style={styles.quote}>
                      <NumText variant="body2" weight="bold">
                        {q.value.toLocaleString("ko-KR")}
                      </NumText>
                      <NumText variant="label2" weight="bold" color={tone}>
                        {up ? "▲" : "▼"} {Math.abs(q.changePercent).toFixed(2)}%
                      </NumText>
                    </Stack>
                  }
                />
              );
            })}
            {sources.length > 0 ? (
              <Text variant="label2" color="inkMuted" style={styles.source}>
                출처: {sources.join(" · ")}
              </Text>
            ) : null}
          </Stack>
        )}

        <SectionHeader title="지표 읽는 법" />
        <Accordion
          title="기준금리가 오르면 뭐가 달라지나요?"
          description="예금 · 적금 금리가 따라 오르고 대출 이자도 올라요. 이미 나온 채권 값은 내리는 편이에요."
        />
        <Accordion
          divider
          title="원/달러 환율은 왜 보나요?"
          description="해외 주식 · ETF 는 달러로 값이 매겨져요. 원화 값이 내리면 같은 주식도 원화로는 더 비싸져요."
        />
        <Accordion
          divider
          title="지수가 내린 날엔 팔아야 하나요?"
          description="하루 등락은 장기 수익과 거의 관계가 없어요. 5년 넘게 둘 돈은 하루 숫자로 정하지 않는 편이 좋아요."
        />

        <Note>{textOf(content, "market.note")}</Note>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: screenPadding,
    paddingBottom: space["5xl"],
  },
  gap: { height: space["4xl"] },
  list: { paddingBottom: space.md },
  quote: { alignItems: "flex-end" },
  source: { paddingTop: space.md },
  glyph: { width: 40, height: 40, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
});
