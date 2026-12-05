import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";

import {
  manwon,
  useInvest,
  type Work,
  WORK_LABEL,
  EdgeBackOnly,
} from "@/features/invest";
import { screenPadding, space } from "@/shared/theme";
import {
  ActionArea,
  Button,
  Chip,
  FormField,
  Note,
  NumText,
  Row,
  ScreenHeader,
  Slider,
  Stack,
  Text,
  ToggleRow,
} from "@/shared/ui";

const WORKS: Work[] = ["employee", "sme", "self", "none"];

function Value({ children }: { children: string }) {
  return (
    <NumText variant="label1" weight="bold" color="brand">
      {children}
    </NumText>
  );
}

export default function ProfileScreen() {
  const { profile, saveProfile } = useInvest();
  const [age, setAge] = useState(profile?.age ?? 28);
  const [salary, setSalary] = useState(profile?.salary ?? 33600000);
  const [work, setWork] = useState<Work>(profile?.work ?? "employee");
  const [homeless, setHomeless] = useState(profile?.homeless ?? true);

  return (
    <>
      <EdgeBackOnly />
      <ScreenHeader title="내 조건" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text variant="label1Reading" color="inkSoft" style={styles.lead}>
          가입 조건과 돌려받는 세금을 계산하는 데만 써요.
        </Text>

        <Stack gap="6xl">
          <FormField label="나이" trailing={<Value>{`만 ${age}세`}</Value>}>
            <Slider
              value={age}
              min={19}
              max={60}
              onChange={setAge}
              accessibilityLabel="나이"
            />
          </FormField>

          <FormField
            label="총급여 (세전 연봉)"
            trailing={<Value>{manwon(salary)}</Value>}
          >
            <Slider
              value={salary}
              min={0}
              max={120000000}
              step={1200000}
              onChange={setSalary}
              accessibilityLabel="총급여"
            />
          </FormField>

          <FormField label="일하는 형태">
            <Row gap="md" style={styles.wrap}>
              {WORKS.map((w) => (
                <Chip
                  key={w}
                  label={WORK_LABEL[w]}
                  selected={w === work}
                  onPress={() => setWork(w)}
                />
              ))}
            </Row>
          </FormField>

          <ToggleRow
            label="무주택 세대주예요"
            on={homeless}
            onChange={setHomeless}
          />
        </Stack>

        <Note>
          가구 소득처럼 여기서 확인할 수 없는 조건은 상품 화면에 따로 적어
          두었어요.
        </Note>
      </ScrollView>

      <ActionArea>
        <Button
          label="저장"
          onPress={() => {
            void saveProfile({ age, salary, work, homeless });
            router.back();
          }}
        />
      </ActionArea>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space["5xl"] },
  lead: { paddingTop: space.md, paddingBottom: space["5xl"] },
  wrap: { flexWrap: "wrap" },
});
