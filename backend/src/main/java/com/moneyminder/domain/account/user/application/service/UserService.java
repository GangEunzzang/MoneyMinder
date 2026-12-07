package com.moneyminder.domain.account.user.application.service;

import com.moneyminder.domain.account.user.application.port.in.UserUseCase;
import com.moneyminder.domain.account.user.application.port.in.dto.request.UserServiceSignupReq;
import com.moneyminder.domain.account.user.application.port.in.dto.response.GuestRegistration;
import com.moneyminder.domain.account.user.application.port.in.dto.response.SocialRegistration;
import com.moneyminder.domain.account.user.application.port.in.dto.response.SocialRegistration.Link;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserResult;
import com.moneyminder.domain.account.user.application.port.out.PasswordHasher;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.account.user.domain.event.UserRegistered;
import com.moneyminder.domain.account.user.domain.type.SocialType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.apache.commons.lang3.StringUtils;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Service
public class UserService implements UserUseCase {

    private static final int GUEST_SECRET_BYTES = 32;
    private static final SecureRandom RANDOM = new SecureRandom();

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
        String knownEmail = StringUtils.trimToNull(email);
        requireProfile(socialType, knownEmail, providerId);

        User user = userRepository.findBySocialAccount(socialType, providerId)
                .or(() -> findByEmail(knownEmail).map(found -> bind(found, socialType, providerId)))
                .orElseGet(() -> register(
                        User.socialCreate(knownEmail, nameOf(name, knownEmail, socialType), socialType, providerId)));

        return UserResult.from(user);
    }

    @Transactional
    @Override
    public SocialRegistration linkSocial(Long linkUserId, String email, String name, String provider,
            String providerId) {
        SocialType socialType = SocialType.fromName(provider);
        String knownEmail = StringUtils.trimToNull(email);
        requireProfile(socialType, knownEmail, providerId);

        Optional<User> member = userRepository.findBySocialAccount(socialType, providerId);
        if (member.isPresent()) {
            Link link = member.get().getId().equals(linkUserId) ? Link.NONE : Link.ACCOUNT_EXISTS;

            return new SocialRegistration(UserResult.from(member.get()), link);
        }

        Optional<User> device = userRepository.findById(linkUserId).filter(User::isGuest);
        if (device.isEmpty() || findByEmail(knownEmail).isPresent()) {
            return new SocialRegistration(registerSocial(email, name, provider, providerId), Link.NONE);
        }

        User linked = device.get();
        linked.attachSocialAccount(socialType, providerId, knownEmail, nameOf(name, knownEmail, socialType));
        User saved = userRepository.save(linked);
        eventPublisher.publishEvent(new UserRegistered(saved.getEmail(), saved.getName()));

        return new SocialRegistration(UserResult.from(saved), Link.LINKED);
    }

    @Transactional
    @Override
    public GuestRegistration registerGuest() {
        String guestId = UUID.randomUUID().toString();
        String secret = randomSecret();

        User guest = register(User.guestCreate(guestId, passwordHasher.hash(secret)));

        return new GuestRegistration(UserResult.from(guest), guestId, secret);
    }

    private String randomSecret() {
        byte[] bytes = new byte[GUEST_SECRET_BYTES];
        RANDOM.nextBytes(bytes);

        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private void requireProfile(SocialType socialType, String email, String providerId) {
        if (StringUtils.isBlank(providerId) || (email == null && !socialType.isEmailOptional())) {
            throw new BaseException(ResultCode.OAUTH2_PROFILE_INCOMPLETE);
        }
    }

    private Optional<User> findByEmail(String email) {
        return email == null ? Optional.empty() : userRepository.findByEmail(email);
    }

    private User bind(User user, SocialType socialType, String providerId) {
        user.bindSocialAccount(socialType, providerId);

        return userRepository.save(user);
    }

    private String nameOf(String name, String email, SocialType socialType) {
        if (StringUtils.isNotBlank(name)) {
            return name;
        }

        return email == null ? socialType.getDescription() + " 사용자" : StringUtils.substringBefore(email, "@");
    }

    private User register(User newUser) {
        User user = userRepository.save(newUser);

        eventPublisher.publishEvent(new UserRegistered(user.getEmail(), user.getName()));

        return user;
    }
}
