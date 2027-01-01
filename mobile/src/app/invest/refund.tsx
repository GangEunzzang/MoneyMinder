import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";

import {
  EdgeBackOnly,
  koreanDate,
  manwon,
  pensionRules,
  refund,
  type RefundBand,
  textOf,
  useInvest,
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

export default function RefundScreen() {
  const { profile, plan, savePlan, content, refundBand, pickRefundBand } =
    useInvest();
  const { pensionPaid } = plan;
  const rules = pensionRules(content);
  const bands: SegmentItem<RefundBand>[] = [
    { value: "low", label: `${manwon(rules.incomeLine)} 이하` },
    { value: "high", label: `${manwon(rules.incomeLine)} 초과` },
  ];
  const [band, setBand] = useState<RefundBand>(
    profile
      ? profile.salary > rules.incomeLine
        ? "high"
        : "low"
      : (refundBand ?? "low"),
  );
  const choose = (next: RefundBand) => {
    setBand(next);
    if (!profile) pickRefundBand(next);
  };
  const [yearly, setYearly] = useState(pensionPaid);
  const [saved, setSaved] = useState(false);
  const salary = band === "low" ? rules.incomeLine : rules.incomeLine + 1;
  const back = refund(yearly, salary, rules);
  const inSavings = Math.min(yearly, rules.savingsLimit);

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
            <Segmented items={bands} value={band} onChange={choose} />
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
              max={rules.totalLimit}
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
          value={manwon(rules.totalLimit - yearly)}
          divider
        />

        <Stack style={styles.message}>
          <SectionMessage
            variant="cautionary"
            title={textOf(content, "refund.early.title")}
            description={textOf(content, "refund.early.body")}
          />
        </Stack>

        <Note>
          {`${koreanDate(rules.asOf)} 기준${rules.source ? ` · ${rules.source}` : ""}\n${textOf(content, "refund.note")}`}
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
