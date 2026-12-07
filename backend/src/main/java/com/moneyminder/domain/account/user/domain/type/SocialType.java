package com.moneyminder.domain.account.user.domain.type;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum SocialType {

    GOOGLE("구글", false),
    KAKAO("카카오", true),
    NAVER("네이버", false),
    NORMAL("일반", false),
    GUEST("게스트", true);

    public static SocialType fromName(String key) {
        for (SocialType socialType : SocialType.values()) {
            if (socialType.name().equalsIgnoreCase(key)) {
                return socialType;
            }
        }
        throw new BaseException(ResultCode.UNSUPPORTED_LOGIN_TYPE);
    }

    private final String description;
    private final boolean emailOptional;
}
