package com.moneyminder.domain.account.auth.adapter.in.oauth2.service;

import com.moneyminder.domain.account.auth.adapter.in.oauth2.domain.PrincipalDetails;
import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.type.AccountLink;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

@Service
public class OAuth2UserInfoService {

    public AuthUser extractUser(Authentication authentication) {
        AuthUser user = resolve(authentication.getPrincipal());

        if (user.id() == null) {
            throw new BaseException(ResultCode.USER_NOT_FOUND);
        }

        return user;
    }

    public AccountLink extractLink(Authentication authentication) {
        if (authentication.getPrincipal() instanceof PrincipalDetails principalDetails) {
            return principalDetails.getLink();
        }

        return AccountLink.NONE;
    }

    private AuthUser resolve(Object principal) {
        if (principal instanceof PrincipalDetails principalDetails) {
            return principalDetails.getUser();
        }

        throw new BaseException(ResultCode.USER_NOT_FOUND);
    }
}
