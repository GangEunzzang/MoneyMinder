package com.moneyminder.domain.account.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;

import com.moneyminder.ControllerTest;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.request.RedisAuthorizationRequestRepository;
import com.moneyminder.global.exception.ResultCode;
import io.restassured.RestAssured;
import io.restassured.response.Response;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.dao.QueryTimeoutException;

class OAuth2FailureResponseTest extends ControllerTest {

    @SpyBean
    private RedisAuthorizationRequestRepository repository;

    @DisplayName("Redis 가 죽어 소셜 로그인을 시작하지 못하면 공통 오류 응답을 준다.")
    @Test
    void whenStartCrashes_thenCommonErrorResponse() {
        doThrow(new QueryTimeoutException("Redis")).when(repository).saveAuthorizationRequest(any(), any(), any());

        assertCommonError(RestAssured.given().redirects().follow(false)
                .queryParam("frontend_redirect_uri", "http://localhost:3000")
                .get("/oauth2/authorization/kakao"));
    }

    @DisplayName("Redis 가 죽어 소셜 로그인에서 돌아오지 못해도 공통 오류 응답을 준다.")
    @Test
    void whenCallbackCrashes_thenCommonErrorResponse() {
        doThrow(new QueryTimeoutException("Redis")).when(repository).removeAuthorizationRequest(any(), any());

        assertCommonError(RestAssured.given().redirects().follow(false)
                .queryParam("code", "code").queryParam("state", "state")
                .get("/login/oauth2/code/kakao"));
    }

    private void assertCommonError(Response response) {
        assertThat(response.statusCode()).isEqualTo(500);
        assertThat(response.jsonPath().getString("message")).isEqualTo(ResultCode.INTERNAL_ERROR.getMessage());
    }
}
