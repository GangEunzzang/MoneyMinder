package com.moneyminder.domain.account.user.application.port.in.dto.response;

public record SocialLinkResult(
        UserResult user,
        Outcome outcome
) {

    public enum Outcome {
        NOT_LINKED,
        LINKED,
        EXISTING
    }
}
