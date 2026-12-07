package com.moneyminder.domain.account.auth.domain;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Base64;
import java.util.regex.Pattern;

/**
 * 로그인을 시작한 쪽만 코드를 토큰으로 바꾸게 묶는다. 시작할 때 난수의 SHA-256 을 맡기고, 바꿀 때 난수를 낸다.
 * 앱 스킴은 다른 앱이 가로챌 수 있어서 코드만으로는 누가 가져왔는지 알 수 없다.
 */
public final class CodeChallenge {

    private static final Pattern CHALLENGE = Pattern.compile("[A-Za-z0-9_-]{43}");
    private static final Pattern VERIFIER = Pattern.compile("[A-Za-z0-9._~-]{43,128}");

    private CodeChallenge() {
    }

    public static boolean isWellFormed(String challenge) {
        return challenge != null && CHALLENGE.matcher(challenge).matches();
    }

    public static boolean matches(String challenge, String verifier) {
        if (verifier == null || !VERIFIER.matcher(verifier).matches()) {
            return false;
        }

        return MessageDigest.isEqual(
                challenge.getBytes(StandardCharsets.US_ASCII), of(verifier).getBytes(StandardCharsets.US_ASCII));
    }

    public static String of(String verifier) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII));

            return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
