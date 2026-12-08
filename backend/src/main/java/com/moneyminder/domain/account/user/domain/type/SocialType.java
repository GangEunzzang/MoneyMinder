package com.moneyminder.domain.account.user.domain.type;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum SocialType {

    GOOGLE("구글"),
    KAKAO("카카오"),
    NAVER("네이버"),
    APPLE("애플"),
    NORMAL("일반");

    public static SocialType fromName(String key) {
        for (SocialType socialType : SocialType.values()) {
            if (socialType.name().equalsIgnoreCase(key)) {
                return socialType;
            }
        }
        throw new BaseException(ResultCode.UNSUPPORTED_LOGIN_TYPE);
    }

    private final String description;
}
