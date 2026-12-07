import { ScrollView, StyleSheet } from "react-native";

import { textOf, useInvest } from "@/features/invest";
import { screenPadding, space } from "@/shared/theme";
import {
  Accordion,
  Note,
  ScreenHeader,
  SectionHeader,
  Stack,
} from "@/shared/ui";

export default function GlossaryScreen() {
  const content = useInvest((s) => s.content);

  return (
    <>
      <ScreenHeader title="용어 풀이" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {content.glossary.map((g, gi) => (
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
        <Note>{textOf(content, "glossary.note")}</Note>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space["6xl"] },
});
