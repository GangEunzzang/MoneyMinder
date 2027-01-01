package com.moneyminder;

import com.moneyminder.domain.account.auth.application.service.TokenService;
import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.user.domain.type.UserRole;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

@Component
public class AuthHelper {

    private static TokenService tokenService;

    @Autowired
    public AuthHelper(TokenService tokenService) {
        AuthHelper.tokenService = tokenService;
    }

    public static final Long USER_ID = 1L;

    public static String getAccessToken() {
        return getAccessToken(USER_ID);
    }

    public static String getAccessToken(Long userId) {
        AuthUser user = new AuthUser(userId, "test-user-" + userId + "@moneyminder.com", "이름", UserRole.USER.getKey());
        return tokenService.generateToken(user).accessToken();
    }
}
