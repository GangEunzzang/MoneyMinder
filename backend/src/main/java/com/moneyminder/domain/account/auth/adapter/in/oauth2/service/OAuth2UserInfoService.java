package com.moneyminder.domain.account.auth.adapter.in.oauth2.service;

import com.moneyminder.domain.account.auth.adapter.in.oauth2.domain.PrincipalDetails;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

@Service
public class OAuth2UserInfoService {

    public PrincipalDetails principalOf(Authentication authentication) {
        if (authentication.getPrincipal() instanceof PrincipalDetails principal
                && (principal.waitsForLink() || hasId(principal))) {
            return principal;
        }

        throw new BaseException(ResultCode.USER_NOT_FOUND);
    }

    private boolean hasId(PrincipalDetails principal) {
        return principal.getUser() != null && principal.getUser().id() != null;
    }
}
