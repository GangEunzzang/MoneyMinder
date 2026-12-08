package com.moneyminder.domain.account.auth.domain;

public record AppleSignIn(
        String identityToken,
        String authorizationCode,
        String rawNonce,
        String fullName,
        String linkTicket
) {
}
