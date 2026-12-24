package com.moneyminder.domain.account.user.application.service;

import com.moneyminder.domain.account.user.application.port.in.WelcomeMailUseCase;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.application.port.out.WelcomeMailer;
import com.moneyminder.domain.account.user.domain.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@RequiredArgsConstructor
@Service
public class WelcomeMailService implements WelcomeMailUseCase {

    private final UserRepository userRepository;
    private final WelcomeMailer welcomeMailer;

    @Override
    public void sendTo(Long userId) {
        userRepository.findById(userId)
                .filter(User::canReceiveMail)
                .ifPresent(user -> welcomeMailer.send(user.getEmail(), user.getName()));
    }
}
