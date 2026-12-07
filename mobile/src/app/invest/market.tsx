import { useEffect } from "react";
import { ScrollView, StyleSheet } from "react-native";

import { koreanDate, textOf, useInvest } from "@/features/invest";
import { DEMO } from "@/shared/lib/api";
import { screenPadding, space } from "@/shared/theme";
import {
  Accordion,
  Band,
  DetailRow,
  ListRow,
  Loading,
  Note,
  NumText,
  ScreenHeader,
  SectionHeader,
  SectionMessage,
  Stack,
  Text,
} from "@/shared/ui";

export default function MarketScreen() {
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
          <DetailRow
            key={r.code}
            label={`${r.label} · ${koreanDate(r.asOf)}`}
            value={`${r.value.toFixed(2)}%`}
            divider={i > 0}
          />
        ))}

        <Stack style={styles.gap} />
        <Band thin />

        <SectionHeader first title="지수 · 환율" />
        {market.quotes.length === 0 ? (
          <SectionMessage
            title="시세 없음"
            description={DEMO ? "웹 데모는 서버 없이 동작해 시세 미표시" : "한국은행 ECOS 응답 없음. 잠시 뒤 다시 확인"}
          />
        ) : (
          <Stack style={styles.list}>
            {market.quotes.map((q) => {
              const up = q.changePercent >= 0;
              // 국내 관례: 오르면 빨강, 내리면 파랑. 색만으로 가르지 않게 화살표를 같이 쓴다.
              const tone = up ? "negative" : "brand";

              return (
                <ListRow
                  key={q.code}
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
          description="하루 등락은 장기 수익과 거의 관계가 없어요. 5년 넘게 둘 돈이라면 하루 숫자로 결정하지 않는 편이 좋아요."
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
});
