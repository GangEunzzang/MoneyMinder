package com.moneyminder.domain.auth.domain.type;

import com.moneyminder.global.exception.BaseException;

public enum OAuthProvider {
    GOOGLE,
    KAKAO,
    NAVER;

    public static OAuthProvider fromRegistrationId(String registrationId) {
        for (OAuthProvider provider : values()) {
            if (provider.name().equalsIgnoreCase(registrationId)) {
                return provider;
            }
        }

        throw new BaseException("Invalid Social Type");
    }
}
