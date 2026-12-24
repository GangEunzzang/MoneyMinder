package com.moneyminder.domain.account.auth.application.port.in;

import com.moneyminder.domain.account.auth.domain.AuthenticatedUser;

public interface TokenUseCase {

    AuthenticatedUser authenticate(String accessToken);

    void revokeAllOf(Long userId);
}
