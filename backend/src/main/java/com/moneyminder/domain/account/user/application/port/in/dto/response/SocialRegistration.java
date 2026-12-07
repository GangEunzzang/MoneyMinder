package com.moneyminder.domain.account.user.application.port.in.dto.response;

public record SocialRegistration(
        UserResult user,
        Link link
) {

    public enum Link {
        NONE,
        LINKED,
        ACCOUNT_EXISTS
    }
}
