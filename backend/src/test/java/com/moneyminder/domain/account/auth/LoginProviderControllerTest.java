package com.moneyminder.domain.account.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.ControllerTest;
import com.moneyminder.domain.account.auth.adapter.out.persistence.jpa.entity.LoginProviderEntity;
import com.moneyminder.domain.account.auth.adapter.out.persistence.jpa.repository.LoginProviderJpaRepository;
import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;
import io.restassured.RestAssured;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

class LoginProviderControllerTest extends ControllerTest {

    @Autowired
    private LoginProviderJpaRepository loginProviderJpaRepository;

    @DisplayName("로그인 없이 물을 수 있고, 켜 둔 제공자만 정한 순서로 준다.")
    @Test
    void whenAsked_thenOnlyOpenInOrder() {
        loginProviderJpaRepository.saveAll(List.of(
                new LoginProviderEntity(OAuthProvider.GOOGLE, true, 3),
                new LoginProviderEntity(OAuthProvider.NAVER, false, 2),
                new LoginProviderEntity(OAuthProvider.KAKAO, true, 1)));

        ExtractableResponse<Response> response = RestAssured.given()
                .when().get("/api/v1/auth/providers")
                .then().extract();

        assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(response.jsonPath().getList("data.providers", String.class)).containsExactly("kakao", "google");
    }
}
