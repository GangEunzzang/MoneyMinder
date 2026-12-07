package com.moneyminder.domain.account.auth.domain;

import com.moneyminder.domain.account.auth.domain.type.AccountLink;

public record SocialLogin(
        AuthUser user,
        AccountLink link
) {
}
