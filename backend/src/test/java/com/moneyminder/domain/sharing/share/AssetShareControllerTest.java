package com.moneyminder.domain.sharing.share;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.AuthHelper;
import com.moneyminder.ControllerTest;
import com.moneyminder.global.exception.ResultCode;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

class AssetShareControllerTest extends ControllerTest {

    private static final Long JIMIN = 9421L;
    private static final Long MINSU = 9422L;
    private static final Long STRANGER = 9423L;

    @Autowired
    private ShareFixture fixture;

    private Long home;
    private Long trip;
    private Long parking;

    @BeforeEach
    void setUpGroups() {
        fixture.awaitEvents();
        home = fixture.group(JIMIN, MINSU);
        trip = fixture.group(JIMIN);
        parking = fixture.asset(JIMIN, "내 파킹통장", 1_240_000);
    }

    @DisplayName("주인은 그룹마다 공유를 켜고 끄며, 상세 토글은 내 그룹마다 켜짐 · 꺼짐을 준다.")
    @Test
    void whenOwnerToggles_thenStatesPerGroup() {
        ExtractableResponse<Response> on = 공유_켜기(JIMIN, parking, home);
        공유_켜기(JIMIN, parking, trip);
        int off = 요청(JIMIN).when().delete(shareUrl(parking, trip)).then().extract().statusCode();
        ExtractableResponse<Response> states = 요청(JIMIN).when().get(sharesUrl(parking)).then().extract();

        assertThat(on.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(on.jsonPath().getLong("data.groupId")).isEqualTo(home);
        assertThat(on.jsonPath().getString("data.groupName")).isEqualTo("그룹" + JIMIN);
        assertThat(on.jsonPath().getBoolean("data.shared")).isTrue();
        assertThat(off).isEqualTo(HttpStatus.OK.value());
        assertThat(states.jsonPath().getList("data.groupId", Long.class)).containsExactly(home, trip);
        assertThat(states.jsonPath().getList("data.shared", Boolean.class)).containsExactly(true, false);
    }

    @DisplayName("내 자산 공유 목록은 공유한 자산마다 그룹을 주고, 공유 안 한 자산은 없다.")
    @Test
    void whenMyShares_thenSharedAssetsOnly() {
        Long savings = fixture.asset(JIMIN, "청년도약계좌", 8_400_000);
        fixture.asset(JIMIN, "비상금", 500_000);
        공유_켜기(JIMIN, parking, home);
        공유_켜기(JIMIN, savings, home);
        공유_켜기(JIMIN, savings, trip);

        ExtractableResponse<Response> mine = 요청(JIMIN).when().get("/api/v1/asset-shares").then().extract();

        assertThat(mine.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(mine.jsonPath().getList("data.assetId", Long.class)).containsExactly(parking, savings);
        assertThat(mine.jsonPath().getList("data[1].groupIds", Long.class)).containsExactly(home, trip);
        assertThat(요청(MINSU).when().get("/api/v1/asset-shares").then().extract().jsonPath().getList("data"))
                .isEmpty();
    }

    @DisplayName("멤버라도 남의 자산은 공유 · 끄기 · 상태 보기를 할 수 없다.")
    @Test
    void whenMemberButNotOwner_thenForbidden() {
        ExtractableResponse<Response> share = 공유_켜기(MINSU, parking, home);
        ExtractableResponse<Response> off = 요청(MINSU).when().delete(shareUrl(parking, home)).then().extract();
        ExtractableResponse<Response> read = 요청(MINSU).when().get(sharesUrl(parking)).then().extract();

        for (ExtractableResponse<Response> response : List.of(share, off, read)) {
            assertThat(response.statusCode()).isEqualTo(HttpStatus.FORBIDDEN.value());
            assertThat(response.jsonPath().getString("message")).isEqualTo(ResultCode.ASSET_FORBIDDEN.getMessage());
        }
        assertThat(fixture.assetShares()).isEmpty();
    }

    @DisplayName("멤버가 아닌 그룹에는 공유할 수 없고, 없는 자산은 찾을 수 없다고 답한다.")
    @Test
    void whenNotMemberOrMissing_thenNotFound() {
        Long strangerGroup = fixture.group(STRANGER);

        ExtractableResponse<Response> notMember = 공유_켜기(JIMIN, parking, strangerGroup);
        ExtractableResponse<Response> missing = 공유_켜기(JIMIN, parking + 100, home);

        assertThat(notMember.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(notMember.jsonPath().getString("message")).isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND.getMessage());
        assertThat(missing.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(missing.jsonPath().getString("message")).isEqualTo(ResultCode.ASSET_NOT_FOUND.getMessage());
        assertThat(fixture.assetShares()).isEmpty();
    }

    private ExtractableResponse<Response> 공유_켜기(Long userId, Long assetId, Long groupId) {
        return 요청(userId).when().put(shareUrl(assetId, groupId)).then().extract();
    }

    private static String sharesUrl(Long assetId) {
        return "/api/v1/assets/" + assetId + "/shares";
    }

    private static String shareUrl(Long assetId, Long groupId) {
        return sharesUrl(assetId) + "/" + groupId;
    }

    private RequestSpecification 요청(Long userId) {
        return RestAssured.given()
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .contentType(ContentType.JSON);
    }
}
