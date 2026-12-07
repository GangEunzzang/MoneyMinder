package com.moneyminder.domain.account.auth.domain;

import com.moneyminder.domain.account.auth.domain.type.LinkOutcome;

public record SocialLogin(
        AuthUser user,
        LinkOutcome link
) {
}
