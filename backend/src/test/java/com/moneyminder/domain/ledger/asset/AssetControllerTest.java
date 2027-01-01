package com.moneyminder.domain.ledger.asset;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.AuthHelper;
import com.moneyminder.ControllerTest;
import com.moneyminder.global.exception.ResultCode;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;

class AssetControllerTest extends ControllerTest {

    private static final String ASSETS = "/api/v1/assets";
    private static final Long OWNER = 701L;
    private static final Long OTHER = 702L;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @DisplayName("자산을 만들고 목록에서 합계와 함께 만든 순서로 보고, 상세로 읽는다.")
    @Test
    void whenCreateAndList_thenTotalAndOrder() {
        ExtractableResponse<Response> created = 만들기(OWNER, body("내 파킹통장", 1_240_000, "2026-12-01", "BANK"));
        만들기(OWNER, body("청년도약계좌", 8_400_000, "2026-11-30", "SAVINGS"));
        만들기(OTHER, body("남의 비상금", 500_000, "2026-10-15", "CASH"));
        long assetId = created.jsonPath().getLong("data.assetId");

        ExtractableResponse<Response> list = 요청(OWNER).when().get(ASSETS).then().extract();
        ExtractableResponse<Response> detail = 요청(OWNER).when().get(ASSETS + "/" + assetId).then().extract();

        assertThat(created.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(list.jsonPath().getLong("data.total")).isEqualTo(9_640_000L);
        assertThat(list.jsonPath().getList("data.assets.name")).containsExactly("내 파킹통장", "청년도약계좌");
        assertThat(list.jsonPath().getList("data.assets.kind")).containsExactly("BANK", "SAVINGS");
        assertThat(list.jsonPath().getList("data.assets.asOf")).containsExactly("2026-12-01", "2026-11-30");
        assertThat(detail.jsonPath().getString("data.name")).isEqualTo("내 파킹통장");
        assertThat(detail.jsonPath().getLong("data.amount")).isEqualTo(1_240_000L);
        assertThat(detail.jsonPath().getMap("data")).doesNotContainKey("userId");
    }

    @DisplayName("자산이 없으면 합계 0원과 빈 목록을 준다.")
    @Test
    void whenNoAssets_thenZeroTotal() {
        ExtractableResponse<Response> list = 요청(OWNER).when().get(ASSETS).then().extract();

        assertThat(list.jsonPath().getLong("data.total")).isZero();
        assertThat(list.jsonPath().getList("data.assets")).isEmpty();
    }

    @DisplayName("고치면 이름 · 금액 · 기준일 · 종류가 바뀌고, 지우면 목록에서 빠지지만 행은 지운 표시로 남는다.")
    @Test
    void whenUpdateAndDelete_thenChangedThenSoftDeleted() {
        long assetId = 만들기(OWNER, body("내 파킹통장", 1_240_000, "2026-12-01", "BANK"))
                .jsonPath().getLong("data.assetId");

        ExtractableResponse<Response> updated = 요청(OWNER).body(body("비상금", 0, "2026-12-14", "CASH"))
                .when().put(ASSETS + "/" + assetId).then().extract();
        int deleted = 요청(OWNER).when().delete(ASSETS + "/" + assetId).then().extract().statusCode();
        ExtractableResponse<Response> afterDelete = 요청(OWNER).when().get(ASSETS + "/" + assetId).then().extract();

        assertThat(updated.jsonPath().getString("data.name")).isEqualTo("비상금");
        assertThat(updated.jsonPath().getLong("data.amount")).isZero();
        assertThat(updated.jsonPath().getString("data.asOf")).isEqualTo("2026-12-14");
        assertThat(updated.jsonPath().getString("data.kind")).isEqualTo("CASH");
        assertThat(deleted).isEqualTo(HttpStatus.OK.value());
        assertThat(afterDelete.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(afterDelete.jsonPath().getString("message")).isEqualTo(ResultCode.ASSET_NOT_FOUND.getMessage());
        assertThat(요청(OWNER).when().get(ASSETS).then().extract().jsonPath().getList("data.assets")).isEmpty();
        assertThat(jdbcTemplate.queryForObject("select is_deleted from asset where id = ?", Boolean.class, assetId))
                .isTrue();
    }

    @DisplayName("남의 자산은 읽기 · 고치기 · 지우기를 할 수 없다.")
    @Test
    void whenNotOwner_thenForbidden() {
        long assetId = 만들기(OWNER, body("내 파킹통장", 1_240_000, "2026-12-01", "BANK"))
                .jsonPath().getLong("data.assetId");

        ExtractableResponse<Response> read = 요청(OTHER).when().get(ASSETS + "/" + assetId).then().extract();
        ExtractableResponse<Response> update = 요청(OTHER).body(body("가로채기", 1, "2026-12-01", "BANK"))
                .when().put(ASSETS + "/" + assetId).then().extract();
        ExtractableResponse<Response> delete = 요청(OTHER).when().delete(ASSETS + "/" + assetId).then().extract();

        for (ExtractableResponse<Response> response : List.of(read, update, delete)) {
            assertThat(response.statusCode()).isEqualTo(HttpStatus.FORBIDDEN.value());
            assertThat(response.jsonPath().getString("message")).isEqualTo(ResultCode.ASSET_FORBIDDEN.getMessage());
        }
        assertThat(요청(OWNER).when().get(ASSETS + "/" + assetId).then().extract().jsonPath().getString("data.name"))
                .isEqualTo("내 파킹통장");
    }

    @DisplayName("이름이 비었거나 20자를 넘거나, 금액이 음수 · 소수이거나, 기준일 · 종류가 없으면 잘못된 요청이다.")
    @Test
    void whenInvalid_thenBadRequest() {
        Map<String, Object> noKind = body("내 파킹통장", 1_000, "2026-12-01", "BANK");
        noKind.remove("kind");
        Map<String, Object> noAsOf = body("내 파킹통장", 1_000, "2026-12-01", "BANK");
        noAsOf.remove("asOf");
        Map<String, Object> fraction = body("내 파킹통장", 1_000, "2026-12-01", "BANK");
        fraction.put("amount", 1_000.5);

        List<Map<String, Object>> invalid = List.of(
                body(" ", 1_000, "2026-12-01", "BANK"),
                body("가".repeat(21), 1_000, "2026-12-01", "BANK"),
                body("내 파킹통장", -1, "2026-12-01", "BANK"),
                body("내 파킹통장", 1_000, "2026-12-01", "STOCK"),
                noKind,
                noAsOf,
                fraction);

        for (Map<String, Object> request : invalid) {
            assertThat(만들기(OWNER, request).statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        }
        assertThat(jdbcTemplate.queryForObject("select count(*) from asset", Long.class)).isZero();
    }

    @DisplayName("토큰 없이는 자산을 볼 수 없다.")
    @Test
    void whenNoToken_thenUnauthorized() {
        int status = RestAssured.given().when().get(ASSETS).then().extract().statusCode();

        assertThat(status).isEqualTo(HttpStatus.UNAUTHORIZED.value());
    }

    private ExtractableResponse<Response> 만들기(Long userId, Map<String, Object> body) {
        return 요청(userId).body(body).when().post(ASSETS).then().extract();
    }

    private static Map<String, Object> body(String name, long amount, String asOf, String kind) {
        Map<String, Object> body = new HashMap<>();
        body.put("name", name);
        body.put("amount", amount);
        body.put("asOf", asOf);
        body.put("kind", kind);
        return body;
    }

    private RequestSpecification 요청(Long userId) {
        return RestAssured.given()
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .contentType(ContentType.JSON);
    }
}
