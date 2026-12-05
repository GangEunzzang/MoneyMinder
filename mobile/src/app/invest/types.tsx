import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet } from "react-native";

import {
  GROUPS,
  type ProductSummary,
  RiskMeter,
  type TypeGroup,
  TypeIconBadge,
  useInvest,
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

type Filter = "all" | TypeGroup;

const TABS: TabItem<Filter>[] = [
  { value: "all", label: "전체" },
  ...GROUPS.map((g) => ({ value: g.id, label: g.label })),
];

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
  const [filter, setFilter] = useState<Filter>("all");
  const products = useInvest((s) => s.products);
  const groups = GROUPS.filter((g) => filter === "all" || g.id === filter);

  return (
    <>
      <ScreenHeader title="투자 종류" />
      <Stack style={styles.tabs}>
        <Tabs items={TABS} value={filter} onChange={setFilter} />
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
              .filter((t) => t.group === g.id)
              .map((t) => (
              <TypeRow key={t.id} item={t} />
            ))}
          </Stack>
        ))}
        <Note>
          {
            "위험등급은 금융투자상품 6단계 기준이에요. 1등급이 가장 위험해요.\n종류마다 흔한 등급을 적었고, 실제 등급은 상품마다 달라요."
          }
        </Note>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  tabs: { paddingHorizontal: screenPadding },
  content: { paddingHorizontal: screenPadding, paddingBottom: space["6xl"] },
});
