package com.moneyminder.domain.account.auth.application.service;

import com.moneyminder.domain.account.auth.application.port.in.AuthUseCase;
import com.moneyminder.domain.account.auth.application.port.out.LinkTicketRepository;
import com.moneyminder.domain.account.auth.application.port.out.LoginCodeRepository;
import com.moneyminder.domain.account.auth.application.port.out.RefreshTokenRepository;
import com.moneyminder.domain.account.auth.application.port.out.UserDirectory;
import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.CodeChallenge;
import com.moneyminder.domain.account.auth.domain.GuestCredential;
import com.moneyminder.domain.account.auth.domain.GuestStart;
import com.moneyminder.domain.account.auth.domain.LoginGrant;
import com.moneyminder.domain.account.auth.domain.LoginResult;
import com.moneyminder.domain.account.auth.domain.SocialLogin;
import com.moneyminder.domain.account.auth.domain.SocialProfile;
import com.moneyminder.domain.account.auth.domain.TokenInfo;
import com.moneyminder.domain.account.auth.domain.type.LinkOutcome;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@RequiredArgsConstructor
@Service
public class AuthService implements AuthUseCase {

    private static final int LOGIN_CODE_BYTES = 32;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final JwtProvider jwtProvider;
    private final UserDirectory userDirectory;
    private final LoginCodeRepository loginCodeRepository;
    private final LinkTicketRepository linkTicketRepository;
    private final RefreshTokenRepository refreshTokenRepository;

    @Override
    public TokenInfo login(String email, String rawPassword) {
        return jwtProvider.generateToken(userDirectory.authenticate(email, rawPassword));
    }

    @Override
    public GuestStart startGuest() {
        GuestCredential guest = userDirectory.registerGuest();

        return GuestStart.of(guest, jwtProvider.generateToken(guest.user()));
    }

    @Override
    public TokenInfo loginGuest(String guestId, String rawSecret) {
        return jwtProvider.generateToken(userDirectory.authenticateGuest(guestId, rawSecret));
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
    public AuthUser registerSocial(SocialProfile profile) {
        return userDirectory.registerSocial(profile, null).user();
    }

    @Override
    public String issueLoginCode(AuthUser user, String codeChallenge) {
        return issue(LoginGrant.forUser(user.id(), codeChallenge));
    }

    @Override
    public String issueLinkLoginCode(SocialProfile profile, Long linkUserId, String codeChallenge) {
        if (!CodeChallenge.isWellFormed(codeChallenge)) {
            throw new BaseException(ResultCode.OAUTH2_CODE_CHALLENGE_REQUIRED);
        }

        return issue(LoginGrant.forLink(profile, linkUserId, codeChallenge));
    }

    /**
     * 코드는 맞든 틀리든 한 번 내면 사라진다. 틀린 난수로 여러 번 맞혀 볼 수 없다.
     */
    @Override
    public LoginResult exchangeLoginCode(String code, String codeVerifier) {
        LoginGrant grant = loginCodeRepository.consume(code)
                .filter(found -> found.accepts(codeVerifier))
                .orElseThrow(() -> new BaseException(ResultCode.LOGIN_CODE_INVALID));

        if (grant.waitsForLink()) {
            SocialLogin login = userDirectory.registerSocial(grant.pendingProfile(), grant.linkUserId());

            if (login.link() == LinkOutcome.LINKED) {
                refreshTokenRepository.deleteAllByUserId(login.user().id());
            }

            return LoginResult.of(jwtProvider.generateToken(login.user()), login.link());
        }

        AuthUser user = userDirectory.findById(grant.userId())
                .orElseThrow(() -> new BaseException(ResultCode.LOGIN_CODE_INVALID));

        return LoginResult.of(jwtProvider.generateToken(user), LinkOutcome.NONE);
    }

    @Override
    public String issueLinkTicket(Long userId) {
        String ticket = randomText();
        linkTicketRepository.save(ticket, userId);

        return ticket;
    }

    @Override
    public Optional<Long> consumeLinkTicket(String ticket) {
        return linkTicketRepository.consume(ticket);
    }

    private String issue(LoginGrant grant) {
        String code = randomText();
        loginCodeRepository.save(code, grant);

        return code;
    }

    private String randomText() {
        byte[] bytes = new byte[LOGIN_CODE_BYTES];
        RANDOM.nextBytes(bytes);

        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
