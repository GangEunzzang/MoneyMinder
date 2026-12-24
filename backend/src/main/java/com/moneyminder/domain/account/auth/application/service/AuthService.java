package com.moneyminder.domain.account.auth.application.service;

import com.moneyminder.domain.account.auth.application.port.in.AuthUseCase;
import com.moneyminder.domain.account.auth.application.port.out.LinkTicketRepository;
import com.moneyminder.domain.account.auth.application.port.out.LoginCodeRepository;
import com.moneyminder.domain.account.auth.application.port.out.UserDirectory;
import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.LoginGrant;
import com.moneyminder.domain.account.auth.domain.SocialLogin;
import com.moneyminder.domain.account.auth.domain.SocialProfile;
import com.moneyminder.domain.account.auth.domain.TokenInfo;
import com.moneyminder.domain.account.auth.domain.type.AccountLink;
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

    private final TokenService tokenService;
    private final UserDirectory userDirectory;
    private final LoginCodeRepository loginCodeRepository;
    private final LinkTicketRepository linkTicketRepository;

    @Override
    public TokenInfo login(String email, String rawPassword) {
        return tokenService.generateToken(userDirectory.authenticate(email, rawPassword));
    }

    @Override
    public TokenInfo reissueToken(String refreshToken) {
        return tokenService.reissueToken(refreshToken);
    }

    @Override
    public void logout(Long userId, String refreshToken) {
        tokenService.discardRefreshToken(userId, refreshToken);
    }

    @Override
    public String issueLoginCode(SocialLogin login, String codeChallenge) {
        String code = randomToken();

        loginCodeRepository.save(code, new LoginGrant(login.user().id(), codeChallenge, login.pendingLink()));

        return code;
    }

    @Override
    public TokenInfo exchangeLoginCode(String code, String codeVerifier) {
        AuthUser user = loginCodeRepository.consume(code)
                .filter(grant -> grant.verifies(codeVerifier))
                .flatMap(this::loginOf)
                .orElseThrow(() -> new BaseException(ResultCode.LOGIN_CODE_INVALID));

        return tokenService.generateToken(user);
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
    public SocialLogin loginSocial(SocialProfile profile, String linkTicket) {
        return deviceUserIdOf(linkTicket)
                .map(userId -> userDirectory.linkSocial(userId, profile))
                .orElseGet(() -> loginWithoutLink(profile, AccountLink.NONE));
    }

    @Override
    public SocialLogin startSocialLogin(SocialProfile profile, String linkTicket) {
        Optional<Long> deviceUserId = deviceUserIdOf(linkTicket);
        AccountLink link = deviceUserId.map(userId -> userDirectory.previewLink(userId, profile))
                .orElse(AccountLink.NONE);

        if (link != AccountLink.LINKED) {
            return loginWithoutLink(profile, link);
        }

        return deviceUserId.flatMap(userDirectory::findById)
                .map(deviceUser -> SocialLogin.linkLater(deviceUser, profile))
                .orElseGet(() -> loginWithoutLink(profile, AccountLink.NONE));
    }

    private Optional<AuthUser> loginOf(LoginGrant grant) {
        if (grant.pendingLink() == null) {
            return userDirectory.findById(grant.userId());
        }

        return Optional.of(userDirectory.linkSocial(grant.userId(), grant.pendingLink()).user());
    }

    private SocialLogin loginWithoutLink(SocialProfile profile, AccountLink link) {
        return SocialLogin.of(userDirectory.registerSocial(profile), link);
    }

    private Optional<Long> deviceUserIdOf(String linkTicket) {
        return Optional.ofNullable(linkTicket)
                .filter(StringUtils::isNotBlank)
                .flatMap(linkTicketRepository::consume);
    }

    private String randomToken() {
        byte[] bytes = new byte[RANDOM_TOKEN_BYTES];
        RANDOM.nextBytes(bytes);

        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
