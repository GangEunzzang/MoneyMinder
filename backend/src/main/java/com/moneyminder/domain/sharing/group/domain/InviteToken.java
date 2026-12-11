package com.moneyminder.domain.sharing.group.domain;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import org.springframework.util.Assert;

/** 원문은 만들 때 한 번만 돌려준다. 저장과 대조는 해시로만 하고, 원문은 로그에 남기지 않는다. */
public final class InviteToken {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int TOKEN_BYTES = 32;

    private final String raw;

    private InviteToken(String raw) {
        Assert.hasText(raw, "token must not be empty");

        this.raw = raw;
    }

    public static InviteToken issue() {
        byte[] bytes = new byte[TOKEN_BYTES];
        RANDOM.nextBytes(bytes);

        return new InviteToken(Base64.getUrlEncoder().withoutPadding().encodeToString(bytes));
    }

    public static InviteToken of(String raw) {
        return new InviteToken(raw.trim());
    }

    public String raw() {
        return raw;
    }

    public String hash() {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8));

            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    @Override
    public String toString() {
        return "InviteToken[****]";
    }
}
