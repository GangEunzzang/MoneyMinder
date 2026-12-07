package com.moneyminder.domain.account.auth.properties;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Getter
@Setter
@Component
@ConfigurationProperties("auth.oauth2")
public class OAuth2Properties {

    List<String> authorizedRedirectUris = new ArrayList<>();

    /**
     * 로그인 뒤 토큰을 실어 보낼 주소다. 스킴까지 같아야 한다 — 호스트만 보면 다른 앱의 스킴으로 토큰이 샌다.
     */
    public boolean isAppScheme(String redirectUri) {
        String scheme = URI.create(redirectUri).getScheme();

        return !"http".equalsIgnoreCase(scheme) && !"https".equalsIgnoreCase(scheme);
    }

    public boolean isAuthorized(String redirectUri) {
        if (redirectUri == null) {
            return false;
        }

        URI requested;
        try {
            requested = URI.create(redirectUri);
        } catch (IllegalArgumentException e) {
            return false;
        }

        return authorizedRedirectUris.stream()
                .map(String::trim)
                .map(URI::create)
                .anyMatch(authorized -> authorized.getScheme() != null
                        && authorized.getScheme().equalsIgnoreCase(requested.getScheme())
                        && Objects.equals(authorized.getHost(), requested.getHost())
                        && authorized.getPort() == requested.getPort());
    }
}
