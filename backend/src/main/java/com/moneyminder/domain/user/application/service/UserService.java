package com.moneyminder.domain.user.application.service;

import com.moneyminder.domain.user.application.port.in.UserUseCase;
import com.moneyminder.domain.user.application.port.in.dto.request.UserServiceSignupReq;
import com.moneyminder.domain.user.application.port.in.dto.response.UserResult;
import com.moneyminder.domain.user.application.port.out.UserRepository;
import com.moneyminder.domain.user.domain.User;
import com.moneyminder.domain.user.domain.event.UserRegistered;
import com.moneyminder.domain.user.domain.type.SocialType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Service
public class UserService implements UserUseCase {

    private final UserRepository userRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Override
    public void signup(UserServiceSignupReq request) {
        User user = request.toDomain();

        if (userRepository.findByEmail(user.getEmail()).isPresent()) {
            throw new BaseException(ResultCode.USER_ALREADY_EXISTS);
        }

        userRepository.save(user);
    }

    @Transactional
    @Override
    public UserResult registerSocial(String email, String name, String provider) {
        User user = userRepository.findByEmail(email)
                .orElseGet(() -> register(User.socialCreate(email, name, SocialType.fromName(provider))));

        return UserResult.from(user);
    }

    private User register(User newUser) {
        User user = userRepository.save(newUser);

        eventPublisher.publishEvent(new UserRegistered(user.getEmail(), user.getName()));

        return user;
    }
}
