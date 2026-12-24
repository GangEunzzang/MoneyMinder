package com.moneyminder.domain.platform.appversion;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.ControllerTest;
import com.moneyminder.domain.platform.appversion.adapter.out.persistence.entity.AppVersionPolicyEntity;
import com.moneyminder.domain.platform.appversion.adapter.out.persistence.repository.AppVersionPolicyJpaRepository;
import com.moneyminder.domain.platform.appversion.domain.type.AppPlatform;
import io.restassured.RestAssured;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

class AppVersionControllerTest extends ControllerTest {

    private static final String PATH = "/api/v1/app-versions/check";
    private static final String STORE = "https://apps.apple.com/app/id000";

    @Autowired
    private AppVersionPolicyJpaRepository appVersionPolicyRepository;

    @DisplayName("로그인 없이 물을 수 있고, 최소 지원 버전보다 낮으면 강제다.")
    @Test
    void whenBelowMin_thenForceWithoutLogin() {
        정책(AppPlatform.IOS, "1.2.0", "1.5.0");

        ExtractableResponse<Response> response = 확인("ios", "1.1.9");

        assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(response.jsonPath().getString("data.status")).isEqualTo("FORCE");
        assertThat(response.jsonPath().getString("data.minSupportedVersion")).isEqualTo("1.2.0");
        assertThat(response.jsonPath().getString("data.latestVersion")).isEqualTo("1.5.0");
        assertThat(response.jsonPath().getString("data.storeUrl")).isEqualTo(STORE);
        assertThat(response.jsonPath().getString("data.message")).isEqualTo("강제 문구");
    }

    @DisplayName("최소 이상 최신 미만이면 권고, 최신 이상이면 그대로 둔다.")
    @Test
    void whenBetweenOrLatest_thenRecommendOrOk() {
        정책(AppPlatform.IOS, "1.2.0", "1.5.0");

        ExtractableResponse<Response> recommend = 확인("IOS", "1.2.0");
        ExtractableResponse<Response> ok = 확인("ios", "1.5.0");

        assertThat(recommend.jsonPath().getString("data.status")).isEqualTo("RECOMMEND");
        assertThat(recommend.jsonPath().getString("data.message")).isEqualTo("권고 문구");
        assertThat(ok.jsonPath().getString("data.status")).isEqualTo("OK");
        assertThat(ok.jsonPath().getString("data.message")).isNull();
    }

    @DisplayName("플랫폼마다 정책이 따로다.")
    @Test
    void whenOtherPlatform_thenOwnPolicy() {
        정책(AppPlatform.IOS, "2.0.0", "2.0.0");
        정책(AppPlatform.ANDROID, "1.0.0", "1.0.0");

        assertThat(확인("ios", "1.0.0").jsonPath().getString("data.status")).isEqualTo("FORCE");
        assertThat(확인("android", "1.0.0").jsonPath().getString("data.status")).isEqualTo("OK");
    }

    @DisplayName("정책 행이 없으면 막지 않는다.")
    @Test
    void whenNoPolicy_thenOk() {
        ExtractableResponse<Response> response = 확인("android", "0.0.1");

        assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(response.jsonPath().getString("data.status")).isEqualTo("OK");
        assertThat(response.jsonPath().getString("data.storeUrl")).isNull();
    }

    @DisplayName("운영자가 버전을 잘못 적은 행은 없는 것으로 보고 막지 않는다.")
    @Test
    void whenPolicyRowIsBroken_thenOk() {
        정책(AppPlatform.IOS, "1.x", "1.5.0");

        ExtractableResponse<Response> response = 확인("ios", "1.0.0");

        assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(response.jsonPath().getString("data.status")).isEqualTo("OK");
    }

    @DisplayName("모르는 플랫폼, 읽을 수 없는 버전, 빠진 값은 400 이다.")
    @Test
    void whenBadInput_thenBadRequest() {
        정책(AppPlatform.IOS, "1.2.0", "1.5.0");

        assertThat(확인("web", "1.0.0").statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(확인("ios", "abc").statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(RestAssured.given().when().get(PATH).then().extract().statusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(RestAssured.given().queryParam("platform", "ios").when().get(PATH).then().extract().statusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST.value());
    }

    @DisplayName("버전 확인만 열려 있고, 그 옆 경로는 여전히 로그인이 필요하다.")
    @Test
    void whenNeighbourPath_thenUnauthorized() {
        int status = RestAssured.given().when().get("/api/v1/app-versions").then().extract().statusCode();

        assertThat(status).isEqualTo(HttpStatus.UNAUTHORIZED.value());
    }

    private void 정책(AppPlatform platform, String min, String latest) {
        appVersionPolicyRepository.save(AppVersionPolicyEntity.builder()
                .platform(platform)
                .minSupportedVersion(min)
                .latestVersion(latest)
                .storeUrl(STORE)
                .forceMessage("강제 문구")
                .recommendMessage("권고 문구")
                .build());
    }

    private ExtractableResponse<Response> 확인(String platform, String version) {
        return RestAssured.given()
                .queryParam("platform", platform)
                .queryParam("version", version)
                .when().get(PATH)
                .then().extract();
    }
}
