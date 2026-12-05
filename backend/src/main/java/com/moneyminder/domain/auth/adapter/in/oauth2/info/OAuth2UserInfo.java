package com.moneyminder.domain.auth.adapter.in.oauth2.info;

import com.moneyminder.domain.auth.domain.type.OAuthProvider;
import java.util.Map;
import lombok.Builder;

@Builder
public record OAuth2UserInfo(
        String email,
        String name,
        OAuthProvider provider
) {

    public static OAuth2UserInfo of(OAuthProvider provider, Map<String, Object> attributes) {
        return switch (provider) {
            case GOOGLE -> ofGoogle(attributes);
            case KAKAO -> ofKaKao(attributes);
            case NAVER -> ofNaver(attributes);
        };
    }

    private static OAuth2UserInfo ofNaver(Map<String, Object> attributes) {
        return OAuth2UserInfo.builder()
                .email((String) attributes.get("email"))
                .name((String) attributes.get("name"))
                .provider(OAuthProvider.NAVER)
                .build();
    }

    private static OAuth2UserInfo ofGoogle(Map<String, Object> attributes) {
        return OAuth2UserInfo.builder()
                .email((String) attributes.get("email"))
                .name((String) attributes.get("name"))
                .provider(OAuthProvider.GOOGLE)
                .build();
    }

    private static OAuth2UserInfo ofKaKao(Map<String, Object> attributes) {
        return null;
    }

}
