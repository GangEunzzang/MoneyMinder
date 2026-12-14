package com.moneyminder.domain.sharing.home;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.AuthHelper;
import com.moneyminder.ControllerTest;
import com.moneyminder.domain.account.auth.adapter.out.persistence.redis.repository.WithdrawnUserRedisRepository;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.ledger.category.domain.type.DefaultCategory;
import com.moneyminder.domain.sharing.share.ShareFixture;
import com.moneyminder.global.config.ClockConfig;
import com.moneyminder.global.exception.ResultCode;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import java.time.LocalDate;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

class LeavePreviewControllerTest extends ControllerTest {

    private static final String GROUPS = "/api/v1/share-groups";

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ShareFixture fixture;

    @Autowired
    private WithdrawnUserRedisRepository withdrawnUserRedisRepository;

    private Long jimin;
    private Long minsu;
    private Long sujin;
    private Long stranger;
    private Long groupId;

    @BeforeEach
    void setUpGroup() {
        fixture.awaitEvents();
        withdrawnUserRedisRepository.deleteAll();
        jimin = 가입("jimin@moneyminder.com", "지민");
        minsu = 가입("minsu@moneyminder.com", "민수");
        sujin = 가입("sujin@moneyminder.com", "수진");
        stranger = 가입("stranger@moneyminder.com", "남");
        groupId = fixture.group(jimin, minsu, sujin);
    }

    @DisplayName("내가 나갈 때 미리보기는 공유한 지출 건수 · 합계 · 자산 · 자동 공유 카드 · 이어받을 관리자 · 그룹 삭제 여부를 준다.")
    @Test
    void whenMine_thenPreviewFields() {
        Long accountId = fixture.record(jimin, fixture.defaultCategory(DefaultCategory.FOOD), null,
                LocalDate.now(ClockConfig.SERVICE_ZONE), 782_400, false);
        요청(jimin).body(Map.of("groupId", groupId)).when()
                .put("/api/v1/account-books/" + accountId + "/share").then().extract();
        fixture.shareAsset(jimin, fixture.asset(jimin, "파킹통장", 1_000_000), groupId);
        요청(jimin).body(Map.of("groupId", groupId)).when()
                .put("/api/v1/payment-methods/" + fixture.card(jimin) + "/auto-share").then().extract();

        ExtractableResponse<Response> response = 미리보기(jimin, "me");

        assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(response.jsonPath().getMap("data")).containsOnlyKeys("sharedExpenseCount", "sharedExpenseTotal",
                "sharedAssetCount", "autoShareCardCount", "nextAdminName", "groupWillBeDeleted");
        assertThat(response.jsonPath().getInt("data.sharedExpenseCount")).isEqualTo(1);
        assertThat(response.jsonPath().getLong("data.sharedExpenseTotal")).isEqualTo(782_400L);
        assertThat(response.jsonPath().getInt("data.sharedAssetCount")).isEqualTo(1);
        assertThat(response.jsonPath().getInt("data.autoShareCardCount")).isEqualTo(1);
        assertThat(response.jsonPath().getString("data.nextAdminName")).isEqualTo("민수");
        assertThat(response.jsonPath().getBoolean("data.groupWillBeDeleted")).isFalse();
    }

    @DisplayName("관리자는 내보낼 멤버의 미리보기를 보고, 멤버가 빠질 땐 이어받을 관리자가 없다.")
    @Test
    void whenAdminPreviewsKick_thenMemberPreview() {
        ExtractableResponse<Response> response = 미리보기(jimin, String.valueOf(sujin));

        assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(response.jsonPath().getInt("data.sharedExpenseCount")).isZero();
        assertThat(response.jsonPath().getString("data.nextAdminName")).isNull();
    }

    @DisplayName("멤버가 다른 멤버의 미리보기를 보면 403, 그룹 밖 사람은 404, 없는 멤버는 404 다.")
    @Test
    void whenNotAllowed_thenRejected() {
        ExtractableResponse<Response> byMember = 미리보기(minsu, String.valueOf(sujin));
        ExtractableResponse<Response> byStranger = 미리보기(stranger, "me");
        ExtractableResponse<Response> strangerTarget = 미리보기(jimin, String.valueOf(stranger));

        assertThat(byMember.statusCode()).isEqualTo(HttpStatus.FORBIDDEN.value());
        assertThat(byMember.jsonPath().getString("message")).isEqualTo(ResultCode.SHARE_GROUP_ADMIN_ONLY.getMessage());
        assertThat(byStranger.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(byStranger.jsonPath().getString("message")).isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND.getMessage());
        assertThat(strangerTarget.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(strangerTarget.jsonPath().getString("message"))
                .isEqualTo(ResultCode.SHARE_GROUP_MEMBER_NOT_FOUND.getMessage());
    }

    private Long 가입(String email, String nickname) {
        User user = User.normalCreate(email, "가입자", "hashed");
        user.changeNickname(nickname);

        return userRepository.save(user).getId();
    }

    private ExtractableResponse<Response> 미리보기(Long userId, String target) {
        return 요청(userId).when().get(GROUPS + "/" + groupId + "/members/" + target + "/leave-previews")
                .then().extract();
    }

    private RequestSpecification 요청(Long userId) {
        return RestAssured.given()
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .contentType(ContentType.JSON);
    }
}
