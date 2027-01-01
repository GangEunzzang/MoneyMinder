package com.moneyminder.domain.account.auth.domain;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Base64;

public record LoginGrant(
        Long userId,
        String codeChallenge,
        SocialProfile pendingLink
) {

    /**
     * 확인값 없이 낸 코드는 verifier 를 보지 않고, 확인값을 걸고 낸 코드는 같은 verifier 를 가진 쪽만 바꾼다.
     * 기기 계정을 이을 코드는 시작한 폰임을 증명해야 하므로 확인값이 반드시 있어야 한다.
     */
    public boolean verifies(String codeVerifier) {
        if (codeChallenge == null) {
            return pendingLink == null;
        }

        if (codeVerifier == null) {
            return false;
        }

        return MessageDigest.isEqual(
                s256(codeVerifier).getBytes(StandardCharsets.US_ASCII),
                codeChallenge.getBytes(StandardCharsets.US_ASCII));
    }

    public static String s256(String codeVerifier) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(codeVerifier.getBytes(StandardCharsets.US_ASCII));

            return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
