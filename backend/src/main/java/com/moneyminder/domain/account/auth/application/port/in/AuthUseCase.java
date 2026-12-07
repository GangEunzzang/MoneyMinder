package com.moneyminder.domain.account.auth.application.port.in;

import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.GuestStart;
import com.moneyminder.domain.account.auth.domain.LoginResult;
import com.moneyminder.domain.account.auth.domain.SocialProfile;
import com.moneyminder.domain.account.auth.domain.TokenInfo;
import java.util.Optional;

public interface AuthUseCase {

    TokenInfo login(String email, String rawPassword);

    GuestStart startGuest();

    TokenInfo loginGuest(String guestId, String rawSecret);

    TokenInfo reissueToken(String refreshToken);

    void logout(Long userId, String refreshToken);

    AuthUser registerSocial(SocialProfile profile);

    String issueLoginCode(AuthUser user, String codeChallenge);

    String issueLinkLoginCode(SocialProfile profile, Long linkUserId, String codeChallenge);

    LoginResult exchangeLoginCode(String code, String codeVerifier);

    String issueLinkTicket(Long userId);

    Optional<Long> consumeLinkTicket(String ticket);
}
