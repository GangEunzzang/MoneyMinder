package com.moneyminder.domain.account.user.application.service;

import com.moneyminder.domain.account.user.application.port.in.UserUseCase;
import com.moneyminder.domain.account.user.application.port.in.dto.request.UserServiceNicknameReq;
import com.moneyminder.domain.account.user.application.port.in.dto.request.UserServiceSignupReq;
import com.moneyminder.domain.account.user.application.port.in.dto.response.SocialLinkResult;
import com.moneyminder.domain.account.user.application.port.in.dto.response.SocialLinkResult.Outcome;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserNicknameResult;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserResult;
import com.moneyminder.domain.account.user.application.port.out.PasswordHasher;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.account.user.domain.event.UserEvent;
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

    @Transactional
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
        SocialType socialType = socialTypeOf(provider, email, providerId);

        User user = userRepository.findBySocialAccount(socialType, providerId)
                .or(() -> userRepository.findByEmail(email).map(found -> bind(found, socialType, providerId)))
                .orElseGet(() -> register(User.socialCreate(email, nameOf(name, email), socialType, providerId)));

        return UserResult.from(user);
    }

    @Transactional(readOnly = true)
    @Override
    public Outcome previewSocialLink(Long deviceUserId, String email, String provider, String providerId) {
        return outcomeOf(deviceUserId, email, socialTypeOf(provider, email, providerId), providerId);
    }

    /**
     * 소셜 계정이 이미 있으면 그 계정으로 들어오고 기기 계정은 건드리지 않는다.
     */
    @Transactional
    @Override
    public SocialLinkResult linkSocial(Long deviceUserId, String email, String name, String provider,
            String providerId) {
        SocialType socialType = socialTypeOf(provider, email, providerId);
        Outcome outcome = outcomeOf(deviceUserId, email, socialType, providerId);
        if (outcome != Outcome.LINKED) {
            return new SocialLinkResult(registerSocial(email, name, provider, providerId), outcome);
        }

        User user = userRepository.getById(deviceUserId);
        user.convertToSocial(email, nameOf(name, email), socialType, providerId);

        return new SocialLinkResult(UserResult.from(userRepository.save(user)), Outcome.LINKED);
    }

    private Outcome outcomeOf(Long deviceUserId, String email, SocialType socialType, String providerId) {
        if (userRepository.findById(deviceUserId).filter(User::isDeviceAccount).isEmpty()) {
            return Outcome.NOT_LINKED;
        }

        if (userRepository.findBySocialAccount(socialType, providerId).isPresent()
                || userRepository.findByEmail(email).isPresent()) {
            return Outcome.EXISTING;
        }

        return Outcome.LINKED;
    }

    @Transactional
    @Override
    public UserNicknameResult changeNickname(UserServiceNicknameReq request) {
        User user = userRepository.getById(request.userId());

        user.changeNickname(request.nickname());

        return UserNicknameResult.from(userRepository.save(user));
    }

    private SocialType socialTypeOf(String provider, String email, String providerId) {
        SocialType socialType = SocialType.fromName(provider);

        if (StringUtils.isAnyBlank(email, providerId)) {
            throw new BaseException(ResultCode.OAUTH2_PROFILE_INCOMPLETE);
        }

        return socialType;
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

        eventPublisher.publishEvent(new UserEvent.Registered(user.getId()));

        return user;
    }
}
