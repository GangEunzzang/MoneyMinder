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
        if (attributes == null) {
            throw new BaseException(ResultCode.OAUTH2_PROFILE_INCOMPLETE);
        }

        return switch (provider) {
            case GOOGLE -> ofGoogle(attributes);
            case KAKAO -> ofKakao(attributes);
            case NAVER -> ofNaver(attributes);
        };
    }

    public SocialProfile toProfile() {
        return new SocialProfile(provider, providerId, email, name);
    }

    private static OAuth2UserInfo ofNaver(Map<String, Object> attributes) {
        return OAuth2UserInfo.builder()
                .email(textOf(attributes.get("email")))
                .name(textOf(attributes.get("name")))
                .provider(OAuthProvider.NAVER)
                .providerId(textOf(attributes.get("id")))
                .build();
    }

    private static OAuth2UserInfo ofGoogle(Map<String, Object> attributes) {
        return OAuth2UserInfo.builder()
                .email(textOf(attributes.get("email")))
                .name(textOf(attributes.get("name")))
                .provider(OAuthProvider.GOOGLE)
                .providerId(textOf(attributes.get("sub")))
                .build();
    }

    /**
     * 카카오는 이메일 동의항목이 심사 대상이라 이메일이 아예 오지 않을 수 있다.
     * 온 이메일도 카카오가 유효 · 인증됨이라고 한 것만 받는다. 아니면 남의 주소일 수 있다.
     */
    private static OAuth2UserInfo ofKakao(Map<String, Object> attributes) {
        Map<String, Object> account = mapOf(attributes.get("kakao_account"));
        Map<String, Object> profile = mapOf(account.get("profile"));
        boolean emailUsable = Boolean.TRUE.equals(account.get("is_email_valid"))
                && Boolean.TRUE.equals(account.get("is_email_verified"));
        String nickname = textOf(profile.get("nickname"));

        return OAuth2UserInfo.builder()
                .email(emailUsable ? textOf(account.get("email")) : null)
                .name(nickname != null ? nickname : textOf(mapOf(attributes.get("properties")).get("nickname")))
                .provider(OAuthProvider.KAKAO)
                .providerId(textOf(attributes.get("id")))
                .build();
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> mapOf(Object value) {
        return value instanceof Map<?, ?> map ? (Map<String, Object>) map : Map.of();
    }

    private static String textOf(Object value) {
        return value == null ? null : value.toString();
    }
}
