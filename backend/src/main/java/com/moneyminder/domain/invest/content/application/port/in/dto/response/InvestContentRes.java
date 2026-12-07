package com.moneyminder.domain.invest.content.application.port.in.dto.response;

import com.moneyminder.domain.invest.content.domain.GlossaryTerm;
import com.moneyminder.domain.invest.content.domain.InvestContent;
import com.moneyminder.domain.invest.content.domain.InvestGroup;
import com.moneyminder.domain.invest.content.domain.InvestParameter;
import com.moneyminder.domain.invest.content.domain.InvestText;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.Builder;

@Builder
public record InvestContentRes(
        String version,
        List<Group> groups,
        List<GlossaryGroup> glossary,
        List<Parameter> parameters,
        List<TextItem> texts
) {

    @Builder
    public record Group(
            String code,
            String label,
            String hint
    ) {

        public static Group from(InvestGroup group) {
            return Group.builder()
                    .code(group.code())
                    .label(group.label())
                    .hint(group.hint())
                    .build();
        }
    }

    @Builder
    public record GlossaryGroup(
            String group,
            List<Term> items
    ) {
    }

    @Builder
    public record Term(
            String term,
            String text
    ) {

        public static Term from(GlossaryTerm term) {
            return Term.builder()
                    .term(term.term())
                    .text(term.description())
                    .build();
        }
    }

    @Builder
    public record Parameter(
            String key,
            String type,
            Double value,
            String text,
            String unit,
            String label,
            LocalDate asOf,
            String source
    ) {

        public static Parameter from(InvestParameter parameter) {
            return Parameter.builder()
                    .key(parameter.getKey())
                    .type(parameter.getType().name())
                    .value(parameter.getNumber() == null ? null : parameter.getNumber().doubleValue())
                    .text(parameter.getText())
                    .unit(parameter.getUnit())
                    .label(parameter.getLabel())
                    .asOf(parameter.getAsOf())
                    .source(parameter.getSource())
                    .build();
        }
    }

    @Builder
    public record TextItem(
            String key,
            String content
    ) {

        public static TextItem from(InvestText text) {
            return TextItem.builder()
                    .key(text.key())
                    .content(text.content())
                    .build();
        }
    }

    public static InvestContentRes from(InvestContent content) {
        return InvestContentRes.builder()
                .version(content.version())
                .groups(content.getGroups().stream().map(Group::from).toList())
                .glossary(grouped(content.getGlossary()))
                .parameters(content.getParameters().stream().map(Parameter::from).toList())
                .texts(content.getTexts().stream().map(TextItem::from).toList())
                .build();
    }

    private static List<GlossaryGroup> grouped(List<GlossaryTerm> terms) {
        Map<String, List<Term>> byGroup = new LinkedHashMap<>();
        terms.forEach(term -> byGroup.computeIfAbsent(term.group(), key -> new ArrayList<>()).add(Term.from(term)));

        return byGroup.entrySet().stream()
                .map(entry -> GlossaryGroup.builder()
                        .group(entry.getKey())
                        .items(List.copyOf(entry.getValue()))
                        .build())
                .toList();
    }
}
