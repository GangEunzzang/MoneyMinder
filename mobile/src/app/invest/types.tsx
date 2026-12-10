import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";

import {
  type ProductSummary,
  RiskMeter,
  TypeIconBadge,
  useInvest,
  textOf,
} from "@/features/invest";
import { screenPadding, space, useColors } from "@/shared/theme";
import {
  IconChevronRight,
  ListRow,
  Note,
  ScreenHeader,
  SectionHeader,
  Stack,
  type TabItem,
  Tabs,
  Text,
} from "@/shared/ui";

const ALL = "all";

/** 돈을 언제 쓸지로 묶는다. 상품 종류(예금 · 주식)보다 「이 돈을 어디에 둘까」에 바로 답한다. */
const PURPOSES = [
  { id: "cash", label: "언제든 꺼내 쓸 돈", hint: "비상금 · 곧 쓸 돈을 두는 곳", from: ["safe"], ids: ["parking", "cma"] },
  { id: "lump", label: "목돈 모을 돈", hint: "1~3년 뒤 쓸 돈 · 정부가 보태 주기도 해요", from: ["policy"], ids: ["deposit", "youth", "housing"] },
  { id: "tax", label: "세금 아끼며 모을 돈", hint: "넣을 때나 불어날 때 세금을 줄여요", from: ["tax"], ids: [] },
  { id: "grow", label: "오래 불릴 돈", hint: "5년 넘게 둘 돈 · 값이 오르내려요", from: ["market"], ids: [] },
] as const;

function purposeOf(item: ProductSummary): string {
  const byId = PURPOSES.find((p) => (p.ids as readonly string[]).includes(item.id));
  if (byId) return byId.id;

  return PURPOSES.find((p) => (p.from as readonly string[]).includes(item.group))?.id ?? "grow";
}

function TypeRow({ item }: { item: ProductSummary }) {
  const c = useColors();

  return (
    <ListRow
      leading={<TypeIconBadge icon={item.icon} />}
      title={item.name}
      subtitle={item.summary}
      below={
        <Stack gap="xs">
          <RiskMeter grade={item.risk} compact />
          <Text variant="caption1" color="inkMuted">
            묶이는 기간 · {item.lock}
          </Text>
        </Stack>
      }
      trailing={<IconChevronRight size={16} color={c.inkFaint} />}
      onPress={() => router.push(item.route ?? `/invest/type/${item.id}`)}
    />
  );
}

export default function TypesScreen() {
  const [filter, setFilter] = useState(ALL);
  const products = useInvest((s) => s.products);
  const content = useInvest((s) => s.content);
  const tabs: TabItem<string>[] = [
    { value: ALL, label: "전체" },
    ...PURPOSES.map((g) => ({ value: g.id, label: g.label })),
  ];
  const groups = PURPOSES.filter((g) => filter === ALL || g.id === filter);

  return (
    <>
      <ScreenHeader title="투자 종류" />
      <Stack style={styles.tabs}>
        <Tabs items={tabs} value={filter} onChange={setFilter} />
      </Stack>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {groups.map((g, i) => (
          <Stack key={g.id}>
            <SectionHeader first={i === 0} title={g.label} />
            <Text variant="label2" color="inkMuted">
              {g.hint}
            </Text>
            {products
              .filter((t) => content.groups.some((cg) => cg.id === t.group) && purposeOf(t) === g.id)
              .map((t) => (
                <TypeRow key={t.id} item={t} />
              ))}
          </Stack>
        ))}
        <Note>{textOf(content, "types.note")}</Note>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  tabs: { paddingHorizontal: screenPadding },
  content: { paddingHorizontal: screenPadding, paddingBottom: space["6xl"] },
});
