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
    ...content.groups.map((g) => ({ value: g.id, label: g.label })),
  ];
  const groups = content.groups.filter(
    (g) => filter === ALL || g.id === filter,
  );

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
              .filter((t) => t.group === g.id)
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
