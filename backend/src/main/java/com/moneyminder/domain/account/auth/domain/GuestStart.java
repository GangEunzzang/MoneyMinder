package com.moneyminder.domain.account.auth.domain;

public record GuestStart(
        String guestId,
        String secret,
        String accessToken,
        String refreshToken
) {

    public static GuestStart of(GuestCredential credential, TokenInfo tokens) {
        return new GuestStart(credential.guestId(), credential.secret(), tokens.accessToken(), tokens.refreshToken());
    }
}
