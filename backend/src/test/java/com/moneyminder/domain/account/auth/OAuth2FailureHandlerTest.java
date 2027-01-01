package com.moneyminder.domain.account.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.OAuth2Properties;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.handler.OAuth2FailureHandler;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.info.OAuth2UserInfo;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.request.OAuth2LoginContext;
import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;
import com.moneyminder.domain.account.user.domain.type.SocialType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;

class OAuth2FailureHandlerTest {

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final OAuth2Properties properties = properties();
    private final OAuth2FailureHandler handler = new OAuth2FailureHandler(objectMapper, properties);

    private static OAuth2Properties properties() {
        OAuth2Properties properties = new OAuth2Properties();
        properties.setAuthorizedRedirectUris(List.of("moneyminder://oauth"));

        return properties;
    }

    @DisplayName("앱이 돌아갈 주소를 남겼으면 실패 사유를 실어 그 주소로 돌려보낸다.")
    @Test
    void whenAppRedirectKnown_thenRedirectsWithError() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest();
        OAuth2LoginContext.stash(request, OAuth2AuthorizationRequest.authorizationCode()
                .authorizationUri("https://provider.example/authorize").clientId("client")
                .attributes(Map.of(OAuth2LoginContext.FRONTEND_REDIRECT_URI, "moneyminder://oauth"))
                .build());
        MockHttpServletResponse response = new MockHttpServletResponse();

        handler.onAuthenticationFailure(request, response,
                new OAuth2AuthenticationException(new OAuth2Error("access_denied")));

        assertThat(response.getRedirectedUrl()).isEqualTo("moneyminder://oauth?error=OAUTH2_LOGIN_FAILED");
        assertThat(request.getSession(false)).isNull();
    }

    @DisplayName("소셜 로그인이 실패하면 빈 200 이 아니라 401 과 오류 본문을 준다.")
    @Test
    void whenAuthenticationFails_thenUnauthorizedWithErrorBody() throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();

        handler.onAuthenticationFailure(new MockHttpServletRequest(), response,
                new OAuth2AuthenticationException(new OAuth2Error("access_denied")));

        JsonNode body = objectMapper.readTree(response.getContentAsString(StandardCharsets.UTF_8));

        assertThat(response.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
        assertThat(response.getContentType()).startsWith("application/json");
        assertThat(body.get("code").asInt()).isEqualTo(ResultCode.OAUTH2_LOGIN_FAILED.getCode());
        assertThat(body.get("message").asText()).isEqualTo(ResultCode.OAUTH2_LOGIN_FAILED.getMessage());
    }

    @DisplayName("원인이 서비스 예외면 그 예외의 상태와 메시지로 답한다.")
    @Test
    void whenCausedByBaseException_thenItsResultCode() throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();
        BaseException cause = new BaseException(ResultCode.UNSUPPORTED_LOGIN_TYPE);

        handler.onAuthenticationFailure(new MockHttpServletRequest(), response,
                new OAuth2AuthenticationException(new OAuth2Error(cause.getResultCode().name()), cause.getMessage(),
                        cause));

        JsonNode body = objectMapper.readTree(response.getContentAsString(StandardCharsets.UTF_8));

        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(body.get("message").asText()).isEqualTo(ResultCode.UNSUPPORTED_LOGIN_TYPE.getMessage());
    }

    @DisplayName("카카오는 id 를 식별자로, kakao_account 의 이메일과 프로필 닉네임을 쓴다.")
    @Test
    void whenKakao_thenNestedAccountMapped() {
        OAuth2UserInfo info = OAuth2UserInfo.of(OAuthProvider.KAKAO, Map.of(
                "id", 4_312_345_678L,
                "kakao_account", Map.of("email", "kakao@moneyminder.com", "profile", Map.of("nickname", "카카오"))));

        assertThat(info.providerId()).isEqualTo("4312345678");
        assertThat(info.email()).isEqualTo("kakao@moneyminder.com");
        assertThat(info.name()).isEqualTo("카카오");
        assertThat(info.provider()).isEqualTo(OAuthProvider.KAKAO);
    }

    @DisplayName("카카오 닉네임 동의가 없으면 이름은 비고, 이메일 동의가 없으면 이메일이 빈다.")
    @Test
    void whenKakaoWithoutProfile_thenNameNull() {
        OAuth2UserInfo emailOnly = OAuth2UserInfo.of(OAuthProvider.KAKAO, Map.of(
                "id", 1L, "kakao_account", Map.of("email", "kakao@moneyminder.com")));
        OAuth2UserInfo nothing = OAuth2UserInfo.of(OAuthProvider.KAKAO, Map.of("id", 2L));

        assertThat(emailOnly.name()).isNull();
        assertThat(emailOnly.email()).isEqualTo("kakao@moneyminder.com");
        assertThat(nothing.email()).isNull();
        assertThat(nothing.providerId()).isEqualTo("2");
    }

    @DisplayName("모르는 제공자 이름은 500 이 아니라 400 예외다.")
    @Test
    void whenUnknownProviderName_thenUnsupported() {
        assertThatThrownBy(() -> OAuthProvider.fromRegistrationId("facebook"))
                .isInstanceOf(BaseException.class)
                .hasFieldOrPropertyWithValue("resultCode", ResultCode.UNSUPPORTED_LOGIN_TYPE);
        assertThatThrownBy(() -> SocialType.fromName("facebook"))
                .isInstanceOf(BaseException.class)
                .hasFieldOrPropertyWithValue("resultCode", ResultCode.UNSUPPORTED_LOGIN_TYPE);
    }
}
