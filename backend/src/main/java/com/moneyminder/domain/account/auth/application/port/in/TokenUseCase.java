package com.moneyminder.domain.account.auth.application.port.in;

import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.TokenInfo;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Optional;
import org.springframework.security.core.Authentication;

public interface TokenUseCase {

    TokenInfo generateToken(AuthUser user);

    boolean validateToken(String token);

    Authentication getAuthentication(String accessToken);

    Optional<String> extractAccessToken(HttpServletRequest request);

    void revokeAllOf(Long userId);
}
