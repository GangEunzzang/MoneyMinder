package com.moneyminder.domain.account.auth.application.service;

import com.moneyminder.domain.account.auth.application.port.in.AuthUseCase;
import com.moneyminder.domain.account.auth.application.port.out.LoginCodeRepository;
import com.moneyminder.domain.account.auth.application.port.out.UserDirectory;
import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.TokenInfo;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.security.SecureRandom;
import java.util.Base64;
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
    public String issueLoginCode(AuthUser user) {
        byte[] bytes = new byte[LOGIN_CODE_BYTES];
        RANDOM.nextBytes(bytes);
        String code = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

        loginCodeRepository.save(code, user.id());

        return code;
    }

    @Override
    public TokenInfo exchangeLoginCode(String code) {
        AuthUser user = loginCodeRepository.consume(code)
                .flatMap(userDirectory::findById)
                .orElseThrow(() -> new BaseException(ResultCode.LOGIN_CODE_INVALID));

        return jwtProvider.generateToken(user);
    }
}
