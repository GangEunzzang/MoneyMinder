import { useEffect } from "react";
import { ScrollView, StyleSheet } from "react-native";

import { koreanDate, useInvest } from "@/features/invest";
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
} from "@/shared/ui";

export default function MarketScreen() {
  const { market, loadMarket } = useInvest();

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
        <Band />

        <SectionHeader first title="지수 · 환율" />
        {market.quotes.length === 0 ? (
          <SectionMessage
            title="시세는 아직 연결하지 않았어요"
            description="지수 · 환율 · 가상자산 값은 정식 자료 제공처를 정한 뒤에 보여 드려요. 그때까지 지어낸 숫자는 넣지 않아요."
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
                  subtitle={q.group}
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

        <Note>
          {
            "금리는 한국은행 발표 기준이에요.\n일반 정보이고 투자 권유가 아니에요."
          }
        </Note>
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
});
