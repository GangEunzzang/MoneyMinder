package com.moneyminder.domain.auth.adapter.in.oauth2.service;

import com.moneyminder.domain.auth.adapter.in.oauth2.domain.PrincipalDetails;
import com.moneyminder.domain.auth.application.port.out.UserDirectory;
import com.moneyminder.domain.auth.domain.AuthUser;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;

@RequiredArgsConstructor
@Service
public class OAuth2UserInfoService {

    private final UserDirectory userDirectory;

    public AuthUser extractUser(Authentication authentication) {
        AuthUser user = resolve(authentication.getPrincipal());

        if (user.id() == null) {
            throw new BaseException(ResultCode.USER_NOT_FOUND);
        }

        return user;
    }

    private AuthUser resolve(Object principal) {
        if (principal instanceof PrincipalDetails principalDetails) {
            return principalDetails.getUser();
        }

        if (principal instanceof OAuth2User oAuth2User && oAuth2User.getAttribute("email") instanceof String email) {
            return userDirectory.findByEmail(email)
                    .orElseThrow(() -> new BaseException(ResultCode.USER_NOT_FOUND));
        }

        throw new BaseException(ResultCode.USER_NOT_FOUND);
    }
}
