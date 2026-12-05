package com.moneyminder;

import com.moneyminder.domain.auth.application.service.JwtProvider;
import com.moneyminder.domain.user.domain.User;
import com.moneyminder.domain.user.domain.type.SocialType;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

@Component
public class AuthHelper {

    private static JwtProvider jwtProvider;

    @Autowired
    public AuthHelper(JwtProvider jwtProvider) {
        AuthHelper.jwtProvider = jwtProvider;
    }

    public static String getAccessToken() {
        User user = User.create("TestUser", "이름", "password", SocialType.GOOGLE);
        return jwtProvider.generateToken(AuthUsers.from(user)).accessToken();
    }
}
