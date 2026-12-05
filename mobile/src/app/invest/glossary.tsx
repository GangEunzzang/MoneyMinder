import { ScrollView, StyleSheet } from "react-native";

import { screenPadding, space } from "@/shared/theme";
import {
  Accordion,
  Note,
  ScreenHeader,
  SectionHeader,
  Stack,
} from "@/shared/ui";

const TERMS: { group: string; items: { term: string; text: string }[] }[] = [
  {
    group: "세금",
    items: [
      {
        term: "세액공제",
        text: "내야 할 세금에서 바로 빼 주는 거예요. 연금저축에 600만원을 넣고 16.5%를 공제받으면 세금 99만원이 줄어요.",
      },
      {
        term: "소득공제",
        text: "세금을 매기는 소득을 줄여 주는 거예요. 줄어드는 세금은 내 세율에 따라 달라요.",
      },
      { term: "비과세", text: "그 수익에는 세금을 아예 매기지 않아요." },
      {
        term: "분리과세",
        text: "다른 소득과 합치지 않고 정해진 세율로 따로 내고 끝내요. ISA 에서 한도를 넘는 수익은 9.9%로 분리과세해요.",
      },
      {
        term: "총급여",
        text: "세전 연봉에서 식대 같은 비과세 수당을 뺀 금액이에요. 연말정산 서류에 적혀 있어요.",
      },
      {
        term: "금융소득종합과세",
        text: "이자와 배당이 한 해 2,000만원을 넘으면 넘는 만큼을 다른 소득과 합쳐 세금을 매겨요.",
      },
    ],
  },
  {
    group: "상품",
    items: [
      {
        term: "ETF (상장지수펀드)",
        text: "지수를 따라가도록 여러 주식 · 채권을 묶은 펀드예요. 주식처럼 증권 계좌에서 사고팔아요.",
      },
      {
        term: "분배금",
        text: "ETF 가 받은 배당 · 이자를 나눠 주는 돈이에요. 주식의 배당과 같아요.",
      },
      {
        term: "운용 보수",
        text: "펀드를 굴려 주는 값으로 해마다 빠지는 돈이에요. 값에 이미 반영돼 따로 내지는 않아요.",
      },
      {
        term: "만기",
        text: "약속한 기간이 끝나 원금과 이자를 돌려받는 날이에요.",
      },
    ],
  },
  {
    group: "위험",
    items: [
      {
        term: "예금자보호",
        text: "금융회사가 무너져도 한 곳마다 원금과 이자를 합쳐 1억원까지 돌려받는 제도예요. 펀드 · 주식 · 가상자산은 대상이 아니에요.",
      },
      {
        term: "위험등급",
        text: "금융투자상품에 붙는 6단계 등급이에요. 1등급이 가장 위험하고 6등급이 가장 덜 위험해요.",
      },
      {
        term: "원금 손실",
        text: "넣은 돈보다 적게 돌려받는 거예요. 값이 내렸을 때 팔면 생겨요.",
      },
      {
        term: "분산 투자",
        text: "한 곳에 몰지 않고 여러 자산에 나눠 담는 거예요. 하나가 크게 내려도 전체는 덜 흔들려요.",
      },
      {
        term: "복리",
        text: "이자에도 다시 이자가 붙는 거예요. 기간이 길수록 차이가 커져요.",
      },
    ],
  },
];

export default function GlossaryScreen() {
  return (
    <>
      <ScreenHeader title="용어 풀이" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {TERMS.map((g, gi) => (
          <Stack key={g.group}>
            <SectionHeader first={gi === 0} title={g.group} />
            {g.items.map((t, i) => (
              <Accordion
                key={t.term}
                title={t.term}
                description={t.text}
                divider={i > 0}
              />
            ))}
          </Stack>
        ))}
        <Note>
          2026년 12월 6일 기준이에요. 세법이 바뀌면 숫자가 달라질 수 있어요.
        </Note>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space["6xl"] },
});
