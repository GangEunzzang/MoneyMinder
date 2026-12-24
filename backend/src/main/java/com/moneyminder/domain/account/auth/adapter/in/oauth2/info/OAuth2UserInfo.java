package com.moneyminder.domain.account.auth.adapter.in.oauth2.info;

import com.moneyminder.domain.account.auth.domain.SocialProfile;
import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.Map;
import lombok.Builder;

@Builder
public record OAuth2UserInfo(
        String email,
        String name,
        OAuthProvider provider,
        String providerId
) {

    public static OAuth2UserInfo of(OAuthProvider provider, Map<String, Object> attributes) {
        return switch (provider) {
            case GOOGLE -> ofGoogle(attributes);
            case KAKAO -> ofKakao(attributes);
            case NAVER -> ofNaver(attributes);
            case APPLE -> throw new BaseException(ResultCode.UNSUPPORTED_LOGIN_TYPE);
        };
    }

    public SocialProfile toProfile() {
        return new SocialProfile(email, name, provider, providerId);
    }

    private static OAuth2UserInfo ofNaver(Map<String, Object> attributes) {
        return OAuth2UserInfo.builder()
                .email((String) attributes.get("email"))
                .name((String) attributes.get("name"))
                .provider(OAuthProvider.NAVER)
                .providerId(textOf(attributes.get("id")))
                .build();
    }

    private static OAuth2UserInfo ofKakao(Map<String, Object> attributes) {
        Map<?, ?> account = mapOf(attributes.get("kakao_account"));
        Map<?, ?> profile = mapOf(account.get("profile"));

        return OAuth2UserInfo.builder()
                .email((String) account.get("email"))
                .name((String) profile.get("nickname"))
                .provider(OAuthProvider.KAKAO)
                .providerId(textOf(attributes.get("id")))
                .build();
    }

    private static OAuth2UserInfo ofGoogle(Map<String, Object> attributes) {
        return OAuth2UserInfo.builder()
                .email((String) attributes.get("email"))
                .name((String) attributes.get("name"))
                .provider(OAuthProvider.GOOGLE)
                .providerId(textOf(attributes.get("sub")))
                .build();
    }

    private static Map<?, ?> mapOf(Object value) {
        return value instanceof Map<?, ?> map ? map : Map.of();
    }

    private static String textOf(Object value) {
        return value == null ? null : value.toString();
    }
}
