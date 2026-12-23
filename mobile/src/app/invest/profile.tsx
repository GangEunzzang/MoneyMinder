import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";

import { EdgeBackOnly, manwon, MAX_SALARY, useInvest, type Work, WORK_LABEL } from "@/features/invest";
import { screenPadding, space, useColors } from "@/shared/theme";
import {
  ActionArea,
  AmountSheet,
  BottomSheet,
  Button,
  IconChevronRight,
  ListRow,
  Note,
  ScreenHeader,
  SectionMessage,
  SheetOption,
  Stack,
} from "@/shared/ui";

const WORKS: Work[] = ["employee", "sme", "self", "none"];

type Editing = "age" | "salary" | "work" | "home" | null;

export default function ProfileScreen() {
  const c = useColors();
  const { profile, saveProfile } = useInvest();
  const [age, setAge] = useState(profile?.age ?? 28);
  const [salary, setSalary] = useState(profile?.salary ?? 33600000);
  const [work, setWork] = useState<Work>(profile?.work ?? "employee");
  const [homeless, setHomeless] = useState(profile?.homeless ?? true);
  const [editing, setEditing] = useState<Editing>(null);
  const chevron = <IconChevronRight size={16} color={c.inkFaint} />;
  const close = () => setEditing(null);

  return (
    <>
      <EdgeBackOnly />
      <ScreenHeader title="내 조건" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack style={styles.lead}>
          <SectionMessage title="내 계정에 저장해요" description="상품 가입 조건과 돌려받는 세금 계산에만 써요 · 공유 그룹 멤버에게도 보이지 않아요" />
        </Stack>

        <ListRow title="나이" subtitle="청년 상품 나이 조건" value={`만 ${age}세`} trailing={chevron} onPress={() => setEditing("age")} />
        <ListRow title="총급여 (세전 연봉)" subtitle="소득 조건 · 연말정산 환급 계산" value={manwon(salary)} trailing={chevron} onPress={() => setEditing("salary")} />
        <ListRow title="일하는 형태" subtitle="우대형 · 기여금 비율" value={WORK_LABEL[work]} trailing={chevron} onPress={() => setEditing("work")} />
        <ListRow title="무주택 세대주" subtitle="청약 통장 소득공제 조건" value={homeless ? "예" : "아니오"} trailing={chevron} onPress={() => setEditing("home")} />

        <Note>가구 소득처럼 여기서 확인하지 못하는 조건은 상품 화면에 적었어요.</Note>
      </ScrollView>

      <ActionArea>
        <Button
          label="조건 저장"
          onPress={() => {
            void saveProfile({ age, salary, work, homeless });
            router.back();
          }}
        />
      </ActionArea>

      <AmountSheet
        visible={editing === "age" || editing === "salary"}
        title={editing === "age" ? "나이" : "총급여 (세전 연봉)"}
        unit={editing === "age" ? "세" : "원"}
        value={editing === "age" ? age : salary}
        max={editing === "age" ? undefined : MAX_SALARY}
        hint={editing === "age" ? "만 나이 · 병역 기간은 빼고" : "연봉 계약서의 세전 금액"}
        onClose={close}
        onConfirm={(n) => {
          if (editing === "age") setAge(Math.min(Math.max(n, 15), 99));
          else setSalary(n);
          close();
        }}
      />

      <BottomSheet visible={editing === "work"} title="일하는 형태" onClose={close}>
        {WORKS.map((w) => (
          <SheetOption
            key={w}
            label={WORK_LABEL[w]}
            selected={w === work}
            onPress={() => {
              setWork(w);
              close();
            }}
          />
        ))}
      </BottomSheet>

      <BottomSheet visible={editing === "home"} title="무주택 세대주인가요?" onClose={close}>
        {[true, false].map((v) => (
          <SheetOption
            key={String(v)}
            label={v ? "예" : "아니오"}
            selected={v === homeless}
            onPress={() => {
              setHomeless(v);
              close();
            }}
          />
        ))}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space["5xl"] },
  lead: { paddingTop: space.xl, paddingBottom: space.xl },
});
