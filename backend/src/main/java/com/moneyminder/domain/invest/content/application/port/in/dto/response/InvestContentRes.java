package com.moneyminder.domain.invest.content.application.port.in.dto.response;

import com.moneyminder.domain.invest.content.domain.GlossaryTerm;
import com.moneyminder.domain.invest.content.domain.InvestContent;
import com.moneyminder.domain.invest.content.domain.InvestParameter;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public record InvestContentRes(
        String version,
        List<Group> groups,
        List<GlossaryGroup> glossary,
        List<Parameter> parameters,
        List<TextItem> texts
) {

    public record Group(
            String code,
            String label,
            String hint
    ) {
    }

    public record GlossaryGroup(
            String group,
            List<Term> items
    ) {
    }

    public record Term(
            String term,
            String text
    ) {
    }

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

        private static Parameter fromDomain(InvestParameter parameter) {
            return new Parameter(
                    parameter.getKey(),
                    parameter.getType().name(),
                    parameter.getNumber() == null ? null : parameter.getNumber().doubleValue(),
                    parameter.getText(),
                    parameter.getUnit(),
                    parameter.getLabel(),
                    parameter.getAsOf(),
                    parameter.getSource());
        }
    }

    public record TextItem(
            String key,
            String content
    ) {
    }

    public static InvestContentRes fromDomain(InvestContent content) {
        return new InvestContentRes(
                content.version(),
                content.getGroups().stream().map(g -> new Group(g.code(), g.label(), g.hint())).toList(),
                grouped(content.getGlossary()),
                content.getParameters().stream().map(Parameter::fromDomain).toList(),
                content.getTexts().stream().map(t -> new TextItem(t.key(), t.content())).toList());
    }

    private static List<GlossaryGroup> grouped(List<GlossaryTerm> terms) {
        Map<String, List<Term>> byGroup = new LinkedHashMap<>();

        terms.forEach(term -> byGroup.computeIfAbsent(term.group(), key -> new ArrayList<>())
                .add(new Term(term.term(), term.description())));

        return byGroup.entrySet().stream()
                .map(entry -> new GlossaryGroup(entry.getKey(), List.copyOf(entry.getValue())))
                .toList();
    }
}
