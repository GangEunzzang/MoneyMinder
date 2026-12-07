package com.moneyminder.domain.account.auth.domain;

public record GuestCredential(
        AuthUser user,
        String guestId,
        String secret
) {

}
