package com.moneyminder.domain.account.user.domain;

import com.moneyminder.domain.account.user.domain.type.SocialType;
import com.moneyminder.domain.account.user.domain.type.UserRole;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import io.jsonwebtoken.lang.Assert;
import java.util.function.BiPredicate;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.StringUtils;

@Getter
public class User {

    private static final String DEVICE_EMAIL_SUFFIX = "@moneyminder.local";
    private static final String GUEST_NAME = "게스트";

    private final Long id;
    private String email;
    private SocialType socialType;
    private String providerId;
    private String name;
    private String password;
    private UserRole userRole;
    private boolean isEmailVerified;

    @Builder
    private User(Long id, String email, String name, String password, UserRole userRole, SocialType socialType,
            String providerId, boolean isEmailVerified) {
        Assert.notNull(socialType, "socialType must not be null");
        Assert.isTrue(socialType.isEmailOptional() || StringUtils.hasText(email), "email must not be empty");
        Assert.hasText(name, "name must not be empty");
        this.id = id;
        this.email = email;
        this.name = name;
        this.password = password;
        this.userRole = userRole == null ? UserRole.USER : userRole;
        this.socialType = socialType;
        this.providerId = providerId;
        this.isEmailVerified = isEmailVerified;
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

    public static User guestCreate(String guestId, String hashedSecret) {
        Assert.hasText(guestId, "guestId must not be empty");
        Assert.hasText(hashedSecret, "secret must not be empty");

        return User.builder()
                .name(GUEST_NAME)
                .password(hashedSecret)
                .userRole(UserRole.USER)
                .socialType(SocialType.GUEST)
                .providerId(guestId)
                .isEmailVerified(false)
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
     * 로그인 없이 쓰던 계정을 소셜 계정으로 바꾼다. 식별자가 그대로라 기록은 전부 따라온다.
     * 기기가 갖고 있던 비밀값은 여기서 끝난다.
     */
    public void attachSocialAccount(SocialType socialType, String providerId, String email, String name) {
        Assert.hasText(providerId, "providerId must not be empty");
        Assert.isTrue(socialType.isEmailOptional() || StringUtils.hasText(email), "email must not be empty");
        if (!isGuest()) {
            throw new BaseException(ResultCode.EMAIL_REGISTERED_WITH_OTHER_LOGIN);
        }

        this.socialType = socialType;
        this.providerId = providerId;
        this.email = email;
        this.name = name;
        this.password = null;
        this.isEmailVerified = true;
    }

    /**
     * 로그인 없이 쓰는 계정. 예전 앱은 지어낸 이메일로 일반 가입을 했으므로 그 계정도 같이 본다.
     */
    public boolean isGuest() {
        return socialType == SocialType.GUEST
                || (socialType == SocialType.NORMAL && email != null && email.endsWith(DEVICE_EMAIL_SUFFIX));
    }

    public boolean isSocial() {
        return socialType != SocialType.NORMAL && socialType != SocialType.GUEST;
    }

    public void changeName(String name) {
        Assert.hasText(name, "name must not be empty");

        this.name = name;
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
