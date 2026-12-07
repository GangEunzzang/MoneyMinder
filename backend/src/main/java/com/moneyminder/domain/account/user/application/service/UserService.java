package com.moneyminder.domain.account.user.application.service;

import com.moneyminder.domain.account.user.application.port.in.UserUseCase;
import com.moneyminder.domain.account.user.application.port.in.dto.request.UserServiceSignupReq;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserResult;
import com.moneyminder.domain.account.user.application.port.out.PasswordHasher;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.account.user.domain.event.UserRegistered;
import com.moneyminder.domain.account.user.domain.type.SocialType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import lombok.RequiredArgsConstructor;
import org.apache.commons.lang3.StringUtils;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Service
public class UserService implements UserUseCase {

    private final UserRepository userRepository;
    private final PasswordHasher passwordHasher;
    private final ApplicationEventPublisher eventPublisher;

    @Override
    public void signup(UserServiceSignupReq request) {
        if (userRepository.findByEmail(request.email()).isPresent()) {
            throw new BaseException(ResultCode.USER_ALREADY_EXISTS);
        }

        register(request.toDomain(passwordHasher.hash(request.password())));
    }

    @Transactional
    @Override
    public UserResult registerSocial(String email, String name, String provider, String providerId) {
        SocialType socialType = SocialType.fromName(provider);

        if (StringUtils.isAnyBlank(email, providerId)) {
            throw new BaseException(ResultCode.OAUTH2_PROFILE_INCOMPLETE);
        }

        User user = userRepository.findBySocialAccount(socialType, providerId)
                .or(() -> userRepository.findByEmail(email).map(found -> bind(found, socialType, providerId)))
                .orElseGet(() -> register(User.socialCreate(email, nameOf(name, email), socialType, providerId)));

        return UserResult.from(user);
    }

    private User bind(User user, SocialType socialType, String providerId) {
        user.bindSocialAccount(socialType, providerId);

        return userRepository.save(user);
    }

    private String nameOf(String name, String email) {
        return StringUtils.isBlank(name) ? StringUtils.substringBefore(email, "@") : name;
    }

    private User register(User newUser) {
        User user = userRepository.save(newUser);

        eventPublisher.publishEvent(new UserRegistered(user.getEmail(), user.getName()));

        return user;
    }
}
