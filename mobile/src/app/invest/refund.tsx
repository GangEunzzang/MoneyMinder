import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";

import {
  manwon,
  PENSION,
  refund,
  useInvest,
  EdgeBackOnly,
} from "@/features/invest";
import { won } from "@/shared/lib/format";
import { screenPadding, space } from "@/shared/theme";
import {
  ActionArea,
  Band,
  Button,
  DetailRow,
  FormField,
  Note,
  NumText,
  ScreenHeader,
  SectionHeader,
  SectionMessage,
  Segmented,
  type SegmentItem,
  Slider,
  Snackbar,
  Stack,
  Summary,
} from "@/shared/ui";

type Band2 = "low" | "high";

const BANDS: SegmentItem<Band2>[] = [
  { value: "low", label: "5,500만원 이하" },
  { value: "high", label: "5,500만원 초과" },
];

export default function RefundScreen() {
  const { profile, plan, savePlan } = useInvest();
  const { pensionPaid } = plan;
  const [band, setBand] = useState<Band2>(
    profile && profile.salary > PENSION.lowIncome ? "high" : "low",
  );
  const [yearly, setYearly] = useState(pensionPaid || 3600000);
  const [saved, setSaved] = useState(false);
  const salary = band === "low" ? PENSION.lowIncome : PENSION.lowIncome + 1;
  const back = refund(yearly, salary);
  const inSavings = Math.min(yearly, PENSION.savingsLimit);

  return (
    <>
      <EdgeBackOnly />
      <ScreenHeader title="연말정산 환급 계산" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Summary
          label="돌려받는 세금"
          value={won(back.amount)}
          caption={`연 ${manwon(yearly)} × ${(back.rate * 100).toFixed(1)}% · 월 ${manwon(yearly / 12)}씩`}
        />

        <Stack gap="5xl" style={styles.form}>
          <FormField label="총급여">
            <Segmented items={BANDS} value={band} onChange={setBand} />
          </FormField>
          <FormField
            label="올해 연금 계좌에 넣는 돈"
            trailing={
              <NumText variant="label1" weight="bold" color="brand">
                {manwon(yearly)}
              </NumText>
            }
          >
            <Slider
              value={yearly}
              min={0}
              max={PENSION.totalLimit}
              step={300000}
              onChange={setYearly}
              accessibilityLabel="올해 연금 계좌에 넣는 돈"
            />
          </FormField>
        </Stack>

        <Band />

        <SectionHeader first title="어디에 넣나" />
        <DetailRow label="연금저축" value={manwon(inSavings)} />
        <DetailRow
          label="IRP 로 채워야 하는 돈"
          value={manwon(yearly - inSavings)}
          divider
        />
        <DetailRow
          label="남은 한도"
          value={manwon(PENSION.totalLimit - yearly)}
          divider
        />

        <Stack style={styles.message}>
          <SectionMessage
            variant="cautionary"
            title="만 55세 전에 해지하면 16.5%를 내요"
            description="돌려받은 세금보다 더 낼 수 있어요. 그때까지 쓰지 않을 돈만 넣어요."
          />
        </Stack>

        <Note>
          {
            "2026년 12월 6일 기준 · 국세청\n낸 세금이 없으면 돌려받을 것도 없어요. 실제 환급액은 다른 공제에 따라 달라져요."
          }
        </Note>
      </ScrollView>

      <ActionArea>
        <Button
          label="올해 넣은 돈으로 저장"
          onPress={() => {
            void savePlan({ pensionPaid: yearly });
            setSaved(true);
          }}
        />
      </ActionArea>

      <Snackbar
        visible={saved}
        heading="올해 넣은 돈을 저장했어요"
        description="절세 계좌 비교에서 남은 한도를 볼 수 있어요"
        onDismiss={() => setSaved(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space["5xl"] },
  form: { paddingBottom: space["5xl"] },
  message: { paddingTop: space["3xl"] },
});
