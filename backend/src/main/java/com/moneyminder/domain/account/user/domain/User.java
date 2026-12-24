package com.moneyminder.domain.account.user.domain;

import com.moneyminder.domain.account.user.domain.type.SocialType;
import com.moneyminder.domain.account.user.domain.type.UserRole;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.function.BiPredicate;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class User {

    private static final String DEVICE_EMAIL_DOMAIN = "@moneyminder.local";
    public static final int MAX_NICKNAME_LENGTH = 20;

    private final Long id;
    private String email;
    private SocialType socialType;
    private String providerId;
    private String name;
    private String password;
    private UserRole userRole;
    private boolean isEmailVerified;
    private String nickname;

    @Builder
    private User(Long id, String email, String name, String password, UserRole userRole, SocialType socialType,
            String providerId, boolean isEmailVerified, String nickname) {
        Assert.hasText(email, "email must not be empty");
        Assert.hasText(name, "name must not be empty");
        Assert.notNull(socialType, "socialType must not be null");

        this.id = id;
        this.email = email;
        this.name = name;
        this.password = password;
        this.userRole = userRole == null ? UserRole.USER : userRole;
        this.socialType = socialType;
        this.providerId = providerId;
        this.isEmailVerified = isEmailVerified;
        this.nickname = nickname;
    }

    public static User create(String email, String name, String password, SocialType socialType) {
        return User.builder()
                .email(email)
                .name(name)
                .password(password)
                .userRole(UserRole.USER)
                .socialType(socialType)
                .isEmailVerified(socialType != SocialType.NORMAL)
                .build();
    }

    public static User normalCreate(String email, String name, String password) {
        return User.builder()
                .email(email)
                .name(name)
                .password(password)
                .userRole(UserRole.USER)
                .socialType(SocialType.NORMAL)
                .isEmailVerified(false)
                .build();
    }

    public static User socialCreate(String email, String name, SocialType socialType, String providerId) {
        Assert.hasText(providerId, "providerId must not be empty");

        return User.builder()
                .email(email)
                .name(name)
                .password(null)
                .userRole(UserRole.USER)
                .socialType(socialType)
                .providerId(providerId)
                .isEmailVerified(true)
                .build();
    }

    /**
     * 대조 방식은 바깥이 정하고, 무엇과 대조할지는 도메인이 안다.
     * 소셜 가입자는 비밀번호가 없으므로 어떤 입력으로도 통과하지 않는다.
     */
    public void validatePassword(String rawPassword, BiPredicate<String, String> passwordMatcher) {
        if (isSocial() || password == null || !passwordMatcher.test(rawPassword, password)) {
            throw new BaseException(ResultCode.INVALID_PASSWORD);
        }
    }

    /**
     * 식별자를 받아 두기 전에 가입한 소셜 회원만 한 번 묶인다.
     * 일반 가입자나 다른 제공자 · 다른 계정으로 가입한 이메일은 소셜 로그인이 넘겨받지 못한다.
     */
    public void bindSocialAccount(SocialType socialType, String providerId) {
        Assert.hasText(providerId, "providerId must not be empty");

        if (this.socialType != socialType || this.providerId != null) {
            throw new BaseException(ResultCode.EMAIL_REGISTERED_WITH_OTHER_LOGIN);
        }

        this.providerId = providerId;
    }

    /**
     * 기기 계정만 소셜 계정으로 바뀐다. 식별자가 그대로여야 기기에서 쌓은 데이터가 따라온다.
     */
    public void convertToSocial(String email, String name, SocialType socialType, String providerId) {
        Assert.hasText(email, "email must not be empty");
        Assert.hasText(name, "name must not be empty");
        Assert.hasText(providerId, "providerId must not be empty");

        if (!isDeviceAccount() || socialType == null || socialType == SocialType.NORMAL) {
            throw new BaseException(ResultCode.ACCOUNT_LINK_NOT_ALLOWED);
        }

        this.email = email;
        this.name = name;
        this.socialType = socialType;
        this.providerId = providerId;
        this.password = null;
        this.isEmailVerified = true;
    }

    public boolean isDeviceAccount() {
        return socialType == SocialType.NORMAL && email.endsWith(DEVICE_EMAIL_DOMAIN);
    }

    public boolean isSocial() {
        return socialType != SocialType.NORMAL;
    }

    public void changeName(String name) {
        Assert.hasText(name, "name must not be empty");

        this.name = name;
    }

    public void changeNickname(String nickname) {
        String trimmed = nickname == null ? "" : nickname.trim();

        if (trimmed.isEmpty() || trimmed.length() > MAX_NICKNAME_LENGTH) {
            throw new BaseException(ResultCode.USER_NICKNAME_LENGTH);
        }

        this.nickname = trimmed;
    }

    public void changePassword(String encodedPassword) {
        Assert.hasText(encodedPassword, "password must not be empty");

        this.password = encodedPassword;
    }

    public void verifyEmail() {
        this.isEmailVerified = true;
    }

    public boolean isAdmin() {
        return UserRole.ADMIN.equals(userRole);
    }
}
