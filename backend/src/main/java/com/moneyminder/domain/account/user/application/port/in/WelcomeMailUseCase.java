package com.moneyminder.domain.account.user.application.port.in;

public interface WelcomeMailUseCase {

    void sendTo(Long userId);
}
