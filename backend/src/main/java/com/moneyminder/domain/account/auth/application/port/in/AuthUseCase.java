package com.moneyminder.domain.account.auth.application.port.in;

import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.SocialLogin;
import com.moneyminder.domain.account.auth.domain.TokenInfo;
import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;
import java.util.Optional;

public interface AuthUseCase {

    TokenInfo login(String email, String rawPassword);

    TokenInfo reissueToken(String refreshToken);

    void logout(Long userId, String refreshToken);

    String issueLoginCode(AuthUser user, String codeChallenge);

    TokenInfo exchangeLoginCode(String code, String codeVerifier);

    String issueLinkTicket(Long userId);

    Optional<Long> consumeLinkTicket(String ticket);

    SocialLogin loginSocial(String email, String name, OAuthProvider provider, String providerId, String linkTicket);
}
