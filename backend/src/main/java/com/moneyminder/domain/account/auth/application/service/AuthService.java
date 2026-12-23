package com.moneyminder.domain.account.auth.application.service;

import com.moneyminder.domain.account.auth.application.port.in.AuthUseCase;
import com.moneyminder.domain.account.auth.application.port.out.LinkTicketRepository;
import com.moneyminder.domain.account.auth.application.port.out.LoginCodeRepository;
import com.moneyminder.domain.account.auth.application.port.out.UserDirectory;
import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.LoginGrant;
import com.moneyminder.domain.account.auth.domain.SocialLogin;
import com.moneyminder.domain.account.auth.domain.TokenInfo;
import com.moneyminder.domain.account.auth.domain.type.AccountLink;
import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.apache.commons.lang3.StringUtils;
import org.springframework.stereotype.Service;

@RequiredArgsConstructor
@Service
public class AuthService implements AuthUseCase {

    private static final int RANDOM_TOKEN_BYTES = 32;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final JwtProvider jwtProvider;
    private final UserDirectory userDirectory;
    private final LoginCodeRepository loginCodeRepository;
    private final LinkTicketRepository linkTicketRepository;

    @Override
    public TokenInfo login(String email, String rawPassword) {
        return jwtProvider.generateToken(userDirectory.authenticate(email, rawPassword));
    }

    @Override
    public TokenInfo reissueToken(String refreshToken) {
        jwtProvider.validateToken(refreshToken);

        return jwtProvider.reissueToken(refreshToken);
    }

    @Override
    public void logout(Long userId, String refreshToken) {
        jwtProvider.discardRefreshToken(userId, refreshToken);
    }

    @Override
    public String issueLoginCode(AuthUser user, String codeChallenge) {
        String code = randomToken();

        loginCodeRepository.save(code, new LoginGrant(user.id(), codeChallenge));

        return code;
    }

    @Override
    public TokenInfo exchangeLoginCode(String code, String codeVerifier) {
        AuthUser user = loginCodeRepository.consume(code)
                .filter(grant -> grant.verifies(codeVerifier))
                .flatMap(grant -> userDirectory.findById(grant.userId()))
                .orElseThrow(() -> new BaseException(ResultCode.LOGIN_CODE_INVALID));

        return jwtProvider.generateToken(user);
    }

    @Override
    public String issueLinkTicket(Long userId) {
        String ticket = randomToken();

        linkTicketRepository.save(ticket, userId);

        return ticket;
    }

    @Override
    public Optional<Long> consumeLinkTicket(String ticket) {
        return linkTicketRepository.consume(ticket);
    }

    @Override
    public SocialLogin loginSocial(String email, String name, OAuthProvider provider, String providerId,
            String linkTicket) {
        Optional<Long> linkingUserId = Optional.ofNullable(linkTicket)
                .filter(StringUtils::isNotBlank)
                .flatMap(linkTicketRepository::consume);

        return linkingUserId
                .map(userId -> userDirectory.linkSocial(userId, email, name, provider, providerId))
                .orElseGet(() -> new SocialLogin(
                        userDirectory.registerSocial(email, name, provider, providerId), AccountLink.NONE));
    }

    private String randomToken() {
        byte[] bytes = new byte[RANDOM_TOKEN_BYTES];
        RANDOM.nextBytes(bytes);

        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
