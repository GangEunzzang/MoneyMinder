package com.moneyminder.domain.auth.application.service;

import com.moneyminder.domain.auth.application.port.in.AuthUseCase;
import com.moneyminder.domain.auth.application.port.out.UserDirectory;
import com.moneyminder.domain.auth.domain.TokenInfo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@RequiredArgsConstructor
@Service
public class AuthService implements AuthUseCase {

    private final JwtProvider jwtProvider;
    private final UserDirectory userDirectory;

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
}
