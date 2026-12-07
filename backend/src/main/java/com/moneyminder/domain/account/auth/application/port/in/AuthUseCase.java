package com.moneyminder.domain.account.auth.application.port.in;

import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.TokenInfo;

public interface AuthUseCase {

    TokenInfo login(String email, String rawPassword);

    TokenInfo reissueToken(String refreshToken);

    void logout(Long userId, String refreshToken);

    String issueLoginCode(AuthUser user);

    TokenInfo exchangeLoginCode(String code);
}
