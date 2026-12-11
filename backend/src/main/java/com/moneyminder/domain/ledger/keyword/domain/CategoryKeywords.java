package com.moneyminder.domain.ledger.keyword.domain;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class CategoryKeywords {

    private static final char FIELD = '\u001f';
    private static final char ROW = '\u001e';

    private final List<KeywordGroup> groups;

    private CategoryKeywords(List<KeywordGroup> groups) {
        Assert.notNull(groups, "groups must not be null");

        this.groups = groups.stream().filter(group -> !group.words().isEmpty()).toList();
    }

    public static CategoryKeywords of(List<KeywordGroup> groups) {
        return new CategoryKeywords(groups);
    }

    /** 내려 주는 내용이 같으면 같은 값이다. 앱은 이 값이 바뀌었을 때만 표를 다시 받는다. */
    public String version() {
        StringBuilder builder = new StringBuilder();

        for (KeywordGroup group : groups) {
            builder.append(group.categoryCode()).append(FIELD)
                    .append(String.join(",", group.labels())).append(FIELD)
                    .append(String.join(",", group.words())).append(ROW);
        }

        return sha256(builder.toString());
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
