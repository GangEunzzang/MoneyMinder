package com.moneyminder.domain.account.user.adapter.out.auth;

import com.moneyminder.domain.account.auth.application.port.in.AppleAuthUseCase;
import com.moneyminder.domain.account.user.application.port.out.OwnedDataEraser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserAppleCredentialEraserAdapter implements OwnedDataEraser {

    private final AppleAuthUseCase appleAuthUseCase;

    @Override
    public void eraseAllOf(Long userId) {
        appleAuthUseCase.forget(userId);
    }
}
