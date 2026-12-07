package com.moneyminder.domain.invest.content.domain;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class InvestContent {

    private static final char FIELD = '\u001f';
    private static final char ROW = '\u001e';

    private final List<InvestGroup> groups;
    private final List<GlossaryTerm> glossary;
    private final List<InvestParameter> parameters;
    private final List<InvestText> texts;

    private InvestContent(List<InvestGroup> groups, List<GlossaryTerm> glossary, List<InvestParameter> parameters,
            List<InvestText> texts) {
        Assert.notNull(groups, "groups must not be null");
        Assert.notNull(glossary, "glossary must not be null");
        Assert.notNull(parameters, "parameters must not be null");
        Assert.notNull(texts, "texts must not be null");

        this.groups = List.copyOf(groups);
        this.glossary = List.copyOf(glossary);
        this.parameters = parameters.stream().filter(InvestParameter::isServable).toList();
        this.texts = List.copyOf(texts);
    }

    public static InvestContent of(List<InvestGroup> groups, List<GlossaryTerm> glossary,
            List<InvestParameter> parameters, List<InvestText> texts) {
        return new InvestContent(groups, glossary, parameters, texts);
    }

    /** 내려 주는 내용이 같으면 같은 값이다. 수정 시각에 기대지 않아 행을 손으로 고쳐도 바뀐다. */
    public String version() {
        StringBuilder builder = new StringBuilder();

        groups.forEach(g -> row(builder, "G", g.code(), g.label(), g.hint()));
        glossary.forEach(t -> row(builder, "T", t.group(), t.term(), t.description()));
        parameters.forEach(p -> row(builder, "P", p.getKey(), p.getType().name(),
                p.getNumber() == null ? null : p.getNumber().stripTrailingZeros().toPlainString(), p.getText(),
                p.getUnit(), p.getLabel(), p.getAsOf().toString(), p.getSource()));
        texts.forEach(t -> row(builder, "X", t.key(), t.content()));

        return sha256(builder.toString());
    }

    private static void row(StringBuilder builder, String... fields) {
        for (String field : fields) {
            builder.append(field == null ? "" : field).append(FIELD);
        }
        builder.append(ROW);
    }

    private static String sha256(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));

            return HexFormat.of().formatHex(digest).substring(0, 16);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
