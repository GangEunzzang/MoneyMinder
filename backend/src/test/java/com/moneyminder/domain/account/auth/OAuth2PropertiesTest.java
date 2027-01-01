package com.moneyminder.domain.account.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.domain.account.auth.adapter.in.oauth2.OAuth2Properties;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class OAuth2PropertiesTest {

    private final OAuth2Properties properties = properties();

    private static OAuth2Properties properties() {
        OAuth2Properties properties = new OAuth2Properties();
        properties.setAuthorizedRedirectUris(List.of("moneyminder://oauth", " http://localhost:3000"));

        return properties;
    }

    @DisplayName("허용 목록과 스킴·호스트·포트가 같으면 경로가 달라도 받는다.")
    @Test
    void whenSchemeHostPortMatch_thenAuthorized() {
        assertThat(properties.isAuthorized("moneyminder://oauth")).isTrue();
        assertThat(properties.isAuthorized("moneyminder://oauth/callback")).isTrue();
        assertThat(properties.isAuthorized("http://localhost:3000/oauth/callback")).isTrue();
    }

    @DisplayName("스킴이나 호스트나 포트가 다르거나 주소가 아니면 받지 않는다.")
    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {
            "evilapp://oauth",
            "moneyminder://other",
            "https://localhost:3000",
            "http://localhost:3001",
            "http://evil.example.com",
            "not a uri",
            ""
    })
    void whenAnyPartDiffers_thenRejected(String redirectUri) {
        assertThat(properties.isAuthorized(redirectUri)).isFalse();
    }
}
