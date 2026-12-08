package com.moneyminder.domain.account.auth.domain.type;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;

public enum OAuthProvider {
    GOOGLE,
    KAKAO,
    NAVER,
    APPLE;

    public static OAuthProvider fromRegistrationId(String registrationId) {
        for (OAuthProvider provider : values()) {
            if (provider.name().equalsIgnoreCase(registrationId)) {
                return provider;
            }
        }

        throw new BaseException(ResultCode.UNSUPPORTED_LOGIN_TYPE);
    }
}
