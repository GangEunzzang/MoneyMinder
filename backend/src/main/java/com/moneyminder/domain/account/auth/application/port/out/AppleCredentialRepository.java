package com.moneyminder.domain.account.auth.application.port.out;

import java.util.Optional;

public interface AppleCredentialRepository {

    void save(Long userId, String refreshToken);

    Optional<String> findRefreshToken(Long userId);

    void deleteByUserId(Long userId);
}
