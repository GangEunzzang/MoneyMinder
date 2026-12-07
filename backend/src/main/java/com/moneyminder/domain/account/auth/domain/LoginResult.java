package com.moneyminder.domain.account.auth.domain;

import com.moneyminder.domain.account.auth.domain.type.LinkOutcome;

public record LoginResult(
        String accessToken,
        String refreshToken,
        LinkOutcome link
) {

    public static LoginResult of(TokenInfo tokens, LinkOutcome link) {
        return new LoginResult(tokens.accessToken(), tokens.refreshToken(), link);
    }
}
