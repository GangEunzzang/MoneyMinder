package com.moneyminder.domain.account.auth.application.port.out;

import java.util.Optional;

public interface AppleTokenClient {

    Optional<String> exchange(String authorizationCode);

    void revoke(String refreshToken);
}
