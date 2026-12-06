package com.moneyminder.domain.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.moneyminder.domain.auth.adapter.in.oauth2.handler.OAuth2FailureHandler;
import com.moneyminder.domain.auth.adapter.in.oauth2.info.OAuth2UserInfo;
import com.moneyminder.domain.auth.domain.type.OAuthProvider;
import com.moneyminder.domain.user.domain.type.SocialType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;

class OAuth2FailureHandlerTest {

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final OAuth2FailureHandler handler = new OAuth2FailureHandler(objectMapper);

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

    @DisplayName("사용자 정보를 읽을 줄 모르는 제공자는 null 이 아니라 400 예외다.")
    @Test
    void whenKakao_thenUnsupported() {
        assertThatThrownBy(() -> OAuth2UserInfo.of(OAuthProvider.KAKAO, Map.of("email", "a@moneyminder.com")))
                .isInstanceOf(BaseException.class)
                .hasFieldOrPropertyWithValue("resultCode", ResultCode.UNSUPPORTED_LOGIN_TYPE);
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
