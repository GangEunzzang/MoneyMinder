package com.moneyminder.domain.account.auth.domain;

import org.apache.commons.lang3.StringUtils;

/**
 * Apple 은 두 번째 로그인부터 이메일을 주지 않을 수 있고, 줘도 중계 주소일 수 있다. 사람은 subject 로만 알아본다.
 */
public record AppleIdentity(
        String subject,
        String email
) {

    private static final String NO_EMAIL_DOMAIN = "@apple.invalid";

    public String emailOrPlaceholder() {
        return StringUtils.isBlank(email) ? subject + NO_EMAIL_DOMAIN : email;
    }
}
