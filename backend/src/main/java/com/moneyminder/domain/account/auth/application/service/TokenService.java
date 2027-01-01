package com.moneyminder.domain.account.auth.application.service;

import com.moneyminder.domain.account.auth.application.port.in.TokenUseCase;
import com.moneyminder.domain.account.auth.application.port.out.RefreshTokenRepository;
import com.moneyminder.domain.account.auth.application.port.out.TokenCodec;
import com.moneyminder.domain.account.auth.application.port.out.UserDirectory;
import com.moneyminder.domain.account.auth.application.port.out.WithdrawnUserRepository;
import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.AuthenticatedUser;
import com.moneyminder.domain.account.auth.domain.RefreshToken;
import com.moneyminder.domain.account.auth.domain.TokenInfo;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Slf4j
@RequiredArgsConstructor
@Service
public class TokenService implements TokenUseCase {

    private final UserDirectory userDirectory;
    private final RefreshTokenRepository refreshTokenRepository;
    private final WithdrawnUserRepository withdrawnUserRepository;
    private final TokenCodec tokenCodec;

    @Override
    public AuthenticatedUser authenticate(String accessToken) {
        AuthenticatedUser user = tokenCodec.readAccess(accessToken);

        if (withdrawnUserRepository.exists(user.userId())) {
            throw new BaseException(ResultCode.USER_WITHDRAWN);
        }

        return user;
    }

    @Override
    public void revokeAllOf(Long userId) {
        refreshTokenRepository.deleteAllByUserId(userId);
        withdrawnUserRepository.save(userId);
    }

    public TokenInfo generateToken(AuthUser user) {
        String accessToken = tokenCodec.issueAccess(user);
        String loginId = UUID.randomUUID().toString();
        String refreshToken = tokenCodec.issueRefresh(loginId);

        refreshTokenRepository.save(RefreshToken.create(loginId, user.id(), refreshToken));

        return TokenInfo.create(accessToken, refreshToken);
    }

    public TokenInfo reissueToken(String refreshToken) {
        RefreshToken login = findLogin(refreshToken)
                .orElseThrow(() -> new BaseException(ResultCode.JWT_INVALID));
        AuthUser user = userDirectory.findById(login.getUserId())
                .orElseThrow(() -> new BaseException(ResultCode.USER_NOT_FOUND));

        String loginId = login.getLoginId();
        String current = refreshTokenRepository.rotate(loginId, refreshToken, tokenCodec.issueRefresh(loginId))
                .orElseThrow(() -> {
                    log.warn("이미 바뀐 리프레시 토큰이 다시 와서 로그인을 끝냈다. userId={}", user.id());
                    return new BaseException(ResultCode.JWT_INVALID);
                });

        return TokenInfo.create(tokenCodec.issueAccess(user), current);
    }

    public void discardRefreshToken(Long userId, String refreshToken) {
        try {
            findLogin(refreshToken)
                    .filter(stored -> stored.belongsTo(userId))
                    .ifPresent(refreshTokenRepository::delete);
        } catch (BaseException e) {
            log.debug("만료됐거나 읽을 수 없는 토큰이라 끝낼 로그인이 없다.");
        }
    }

    private Optional<RefreshToken> findLogin(String refreshToken) {
        return tokenCodec.readLoginId(refreshToken)
                .flatMap(loginId -> refreshTokenRepository.findByLoginId(loginId).or(() -> {
                    refreshTokenRepository.adoptLegacy(loginId, refreshToken);
                    return refreshTokenRepository.findByLoginId(loginId);
                }));
    }
}
