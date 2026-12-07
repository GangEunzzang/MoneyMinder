package com.moneyminder.domain.account.user.application.port.in.dto.response;

/**
 * secret 은 여기서 한 번만 나간다. 서버에는 해시만 남는다.
 */
public record GuestRegistration(
        UserResult user,
        String guestId,
        String secret
) {

}
