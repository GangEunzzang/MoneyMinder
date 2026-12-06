package com.moneyminder.domain.user.adapter.out.auth;

import com.moneyminder.domain.auth.application.port.in.TokenUseCase;
import com.moneyminder.domain.user.application.port.out.SessionRevoker;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserSessionRevokerAdapter implements SessionRevoker {

    private final TokenUseCase tokenUseCase;

    @Override
    public void revokeAllOf(Long userId) {
        tokenUseCase.revokeAllOf(userId);
    }
}
