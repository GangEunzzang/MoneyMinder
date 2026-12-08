import { StyleSheet, View } from "react-native";

import { radius, space, useColors } from "@/shared/theme";
import { Row, Text } from "@/shared/ui";

import { RISK_LABEL, type RiskGrade } from "../model/risk";

const CELLS = [6, 5, 4, 3, 2, 1] as const;

/** 금융투자상품 위험등급(1이 가장 위험). 색만으로 가르지 않게 숫자와 이름을 같이 쓴다. */
export function RiskMeter({
  grade,
  compact,
}: {
  grade: RiskGrade;
  compact?: boolean;
}) {
  const c = useColors();

  return (
    <Row gap="md">
      {/* 등급이 없는 상품에 빈 칸 여섯을 그리면 깨진 막대처럼 보인다. 그때는 이름만 쓴다. */}
      {typeof grade === "number" ? (
        <Row gap="xxs" accessibilityElementsHidden>
          {CELLS.map((cell) => (
            <View
              key={cell}
              style={[
                compact ? styles.small : styles.cell,
                {
                  backgroundColor: cell >= grade ? c.inkSoft : c.fill,
                },
              ]}
            />
          ))}
        </Row>
      ) : null}
      <Text
        variant={compact ? "caption1" : "label2"}
        weight="medium"
        color="inkSoft"
      >
        {typeof grade === "number"
          ? `${grade}등급 · ${RISK_LABEL[grade]}`
          : RISK_LABEL[grade]}
      </Text>
    </Row>
  );
}

const styles = StyleSheet.create({
  cell: { width: space.xl, height: space.md, borderRadius: radius.xs },
  small: { width: space.md, height: space.sm, borderRadius: radius.xs },
});
