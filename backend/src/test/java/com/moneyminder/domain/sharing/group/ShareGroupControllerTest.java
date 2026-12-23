package com.moneyminder.domain.sharing.group;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.AuthHelper;
import com.moneyminder.ControllerTest;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.sharing.group.application.port.out.ShareGroupInviteRepository;
import com.moneyminder.domain.sharing.group.domain.InviteToken;
import com.moneyminder.domain.sharing.group.domain.ShareGroupInvite;
import com.moneyminder.global.config.ClockConfig;
import com.moneyminder.global.exception.ResultCode;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

class ShareGroupControllerTest extends ControllerTest {

    private static final String GROUPS = "/api/v1/share-groups";
    private static final String PREVIEWS = "/api/v1/share-invites/previews";
    private static final String ACCEPTANCES = "/api/v1/share-invites/acceptances";

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ShareGroupInviteRepository inviteRepository;

    private Long admin;
    private Long member;
    private Long stranger;
    private long groupId;

    @BeforeEach
    void setUpGroup() {
        admin = 가입("admin@moneyminder.com");
        member = 가입("member@moneyminder.com");
        stranger = 가입("stranger@moneyminder.com");
        groupId = 그룹_만들기(admin, "우리집").jsonPath().getLong("data.groupId");
        참여(member, 초대_링크(admin, groupId).jsonPath().getString("data.token"));
    }

    @DisplayName("그룹을 만들면 만든 사람이 관리자이고, 닉네임이 없으면 식별자로 부른다.")
    @Test
    void whenCreate_thenAdmin() {
        ExtractableResponse<Response> response = 그룹_만들기(stranger, "여행");

        assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(response.jsonPath().getString("data.name")).isEqualTo("여행");
        assertThat(response.jsonPath().getInt("data.memberCount")).isEqualTo(1);
        assertThat(response.jsonPath().getString("data.myRole")).isEqualTo("ADMIN");
        assertThat(response.jsonPath().getString("data.members[0].nickname")).isEqualTo("사용자 %04d".formatted(stranger));
        assertThat(response.jsonPath().getString("data.members[0].joinedAt")).isNotBlank();
    }

    @DisplayName("이름 없이, 또는 30자를 넘겨 그룹을 만들 수 없다.")
    @Test
    void whenCreateWithBadName_thenBadRequest() {
        assertThat(그룹_만들기(stranger, " ").statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(그룹_만들기(stranger, "가".repeat(31)).statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    }

    @DisplayName("로그인하지 않으면 그룹 API 를 쓸 수 없다.")
    @Test
    void whenNoToken_thenUnauthorized() {
        int list = RestAssured.given().when().get(GROUPS).then().extract().statusCode();
        int preview = RestAssured.given().contentType(ContentType.JSON).body(Map.of("token", "x"))
                .when().post(PREVIEWS).then().extract().statusCode();

        assertThat(list).isEqualTo(HttpStatus.UNAUTHORIZED.value());
        assertThat(preview).isEqualTo(HttpStatus.UNAUTHORIZED.value());
    }

    @DisplayName("내 그룹 목록에는 들어간 그룹만 인원 · 내 역할과 함께 나온다.")
    @Test
    void whenListMine_thenJoinedOnly() {
        그룹_만들기(stranger, "남의그룹");

        ExtractableResponse<Response> response = 요청(member).when().get(GROUPS).then().extract();

        assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(response.jsonPath().getList("data.groupId", Long.class)).containsExactly(groupId);
        assertThat(response.jsonPath().getInt("data[0].memberCount")).isEqualTo(2);
        assertThat(response.jsonPath().getString("data[0].myRole")).isEqualTo("MEMBER");
    }

    @DisplayName("멤버는 그룹 요약과 멤버 목록을 본다. 닉네임을 정하면 그 이름으로 보인다.")
    @Test
    void whenMemberReads_thenSummaryAndMembers() {
        int nickname = 요청(admin).body(Map.of("nickname", " 지민 ")).when().put("/api/v1/users/me/nickname")
                .then().extract().statusCode();

        ExtractableResponse<Response> summary = 요청(member).when().get(GROUPS + "/" + groupId).then().extract();
        ExtractableResponse<Response> members = 요청(member).when().get(GROUPS + "/" + groupId + "/members")
                .then().extract();

        assertThat(nickname).isEqualTo(HttpStatus.OK.value());
        assertThat(summary.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(summary.jsonPath().getString("data.name")).isEqualTo("우리집");
        assertThat(summary.jsonPath().getInt("data.memberCount")).isEqualTo(2);
        assertThat(summary.jsonPath().getString("data.myRole")).isEqualTo("MEMBER");
        assertThat(summary.jsonPath().getList("data.members.nickname"))
                .containsExactly("지민", "사용자 %04d".formatted(member));
        assertThat(members.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(members.jsonPath().getList("data.role")).containsExactly("ADMIN", "MEMBER");
    }

    @DisplayName("내 정보는 정한 닉네임을 주고, 정하지 않았으면 비워 준다.")
    @Test
    void whenReadMe_thenNickname() {
        요청(member).body(Map.of("nickname", "지민")).when().put("/api/v1/users/me/nickname").then().statusCode(200);

        assertThat(요청(member).when().get("/api/v1/users/me").then().extract().jsonPath().getString("data.nickname"))
                .isEqualTo("지민");
        assertThat(요청(stranger).when().get("/api/v1/users/me").then().extract().jsonPath()
                .getString("data.nickname")).isNull();
    }

    @DisplayName("닉네임은 비울 수 없고 20자를 넘길 수 없다.")
    @Test
    void whenBadNickname_thenBadRequest() {
        int blank = 요청(admin).body(Map.of("nickname", "")).when().put("/api/v1/users/me/nickname")
                .then().extract().statusCode();
        int tooLong = 요청(admin).body(Map.of("nickname", "가".repeat(21))).when().put("/api/v1/users/me/nickname")
                .then().extract().statusCode();

        assertThat(blank).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(tooLong).isEqualTo(HttpStatus.BAD_REQUEST.value());
    }

    @DisplayName("멤버가 아니면 그룹이 있어도 모든 그룹 API 에서 없는 그룹으로 답한다.")
    @Test
    void whenStranger_thenNotFoundEverywhere() {
        ExtractableResponse<Response> summary = 요청(stranger).when().get(GROUPS + "/" + groupId).then().extract();
        ExtractableResponse<Response> members = 요청(stranger).when().get(GROUPS + "/" + groupId + "/members")
                .then().extract();
        ExtractableResponse<Response> invite = 초대_링크(stranger, groupId);
        ExtractableResponse<Response> revoke = 요청(stranger).when().delete(GROUPS + "/" + groupId + "/invites/1")
                .then().extract();
        ExtractableResponse<Response> kick = 요청(stranger).when().delete(GROUPS + "/" + groupId + "/members/" + member)
                .then().extract();
        ExtractableResponse<Response> leave = 요청(stranger).when().delete(GROUPS + "/" + groupId + "/members/me")
                .then().extract();
        ExtractableResponse<Response> missing = 요청(admin).when().get(GROUPS + "/" + (groupId + 100))
                .then().extract();

        for (ExtractableResponse<Response> response : new ExtractableResponse[]{summary, members, invite, revoke,
                kick, leave, missing}) {
            assertThat(response.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
            assertThat(response.jsonPath().getString("message"))
                    .isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND.getMessage());
        }
    }

    @DisplayName("초대 링크 만들기 · 끊기 · 내보내기는 관리자만 한다.")
    @Test
    void whenMemberDoesAdminWork_thenForbidden() {
        long inviteId = 초대_링크(admin, groupId).jsonPath().getLong("data.inviteId");
        Long third = 가입("third@moneyminder.com");
        참여(third, 초대_링크(admin, groupId).jsonPath().getString("data.token"));

        ExtractableResponse<Response> invite = 초대_링크(member, groupId);
        ExtractableResponse<Response> revoke = 요청(member).when()
                .delete(GROUPS + "/" + groupId + "/invites/" + inviteId).then().extract();
        ExtractableResponse<Response> kick = 요청(member).when().delete(GROUPS + "/" + groupId + "/members/" + third)
                .then().extract();

        for (ExtractableResponse<Response> response : new ExtractableResponse[]{invite, revoke, kick}) {
            assertThat(response.statusCode()).isEqualTo(HttpStatus.FORBIDDEN.value());
            assertThat(response.jsonPath().getString("message"))
                    .isEqualTo(ResultCode.SHARE_GROUP_ADMIN_ONLY.getMessage());
        }
    }

    @DisplayName("관리자는 72시간짜리 초대 링크를 만들고, 원문 토큰은 이때 한 번만 받는다.")
    @Test
    void whenAdminCreatesInvite_thenTokenOnce() {
        ExtractableResponse<Response> response = 초대_링크(admin, groupId);
        String token = response.jsonPath().getString("data.token");
        LocalDateTime expiresAt = LocalDateTime.parse(response.jsonPath().getString("data.expiresAt"));

        assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(token).hasSizeGreaterThanOrEqualTo(40);
        assertThat(expiresAt).isAfter(LocalDateTime.now(ClockConfig.SERVICE_ZONE).plusHours(71)).isBefore(LocalDateTime.now(ClockConfig.SERVICE_ZONE).plusHours(73));
        assertThat(inviteRepository.getByToken(InviteToken.of(token)).getTokenHash()).isNotEqualTo(token);
    }

    @DisplayName("로그인한 사람은 누구나 초대를 미리 보고, 그룹 이름 · 인원 · 내가 이미 멤버인지 본다.")
    @Test
    void whenPreview_thenGroupInfo() {
        String token = 초대_링크(admin, groupId).jsonPath().getString("data.token");

        ExtractableResponse<Response> outsider = 미리보기(stranger, token);
        ExtractableResponse<Response> insider = 미리보기(member, token);

        assertThat(outsider.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(outsider.jsonPath().getLong("data.groupId")).isEqualTo(groupId);
        assertThat(outsider.jsonPath().getString("data.groupName")).isEqualTo("우리집");
        assertThat(outsider.jsonPath().getInt("data.memberCount")).isEqualTo(2);
        assertThat(outsider.jsonPath().getBoolean("data.alreadyMember")).isFalse();
        assertThat(outsider.jsonPath().getBoolean("data.full")).isFalse();
        assertThat(outsider.jsonPath().getString("data.inviterName")).isEqualTo("사용자 %04d".formatted(admin));
        assertThat(insider.jsonPath().getBoolean("data.alreadyMember")).isTrue();
    }

    @DisplayName("미리보기는 링크를 만든 사람의 닉네임을 주고, 그 사람이 그룹을 떠났으면 비운다.")
    @Test
    void whenPreview_thenInviterWhileStillMember() {
        요청(admin).body(Map.of("nickname", "지민")).when().put("/api/v1/users/me/nickname").then().extract();
        String token = 초대_링크(admin, groupId).jsonPath().getString("data.token");

        String named = 미리보기(stranger, token).jsonPath().getString("data.inviterName");
        요청(admin).when().delete(GROUPS + "/" + groupId + "/members/me").then().extract();
        ExtractableResponse<Response> afterLeave = 미리보기(stranger, token);

        assertThat(named).isEqualTo("지민");
        assertThat(afterLeave.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(afterLeave.jsonPath().getMap("data")).containsKey("inviterName");
        assertThat(afterLeave.jsonPath().getString("data.inviterName")).isNull();
    }

    @DisplayName("멤버 목록은 기기 계정(게스트)인지만 알려주고 계정의 다른 정보는 주지 않는다.")
    @Test
    void whenGuestJoins_thenMarkedGuest() {
        Long guest = 가입("device-1234@moneyminder.local");
        참여(guest, 초대_링크(admin, groupId).jsonPath().getString("data.token"));

        ExtractableResponse<Response> summary = 요청(admin).when().get(GROUPS + "/" + groupId).then().extract();
        ExtractableResponse<Response> members = 요청(admin).when().get(GROUPS + "/" + groupId + "/members")
                .then().extract();

        assertThat(summary.jsonPath().getList("data.members.guest")).containsExactly(false, false, true);
        assertThat(members.jsonPath().getList("data.guest")).containsExactly(false, false, true);
        assertThat(members.jsonPath().getMap("data[2]").keySet())
                .containsExactlyInAnyOrder("userId", "nickname", "role", "joinedAt", "guest");
    }

    @DisplayName("없는 토큰이나 빈 토큰으로는 미리 볼 수 없다.")
    @Test
    void whenPreviewUnknownToken_thenNotFound() {
        ExtractableResponse<Response> unknown = 미리보기(stranger, "없는-토큰");
        ExtractableResponse<Response> blank = 미리보기(stranger, "");

        assertThat(unknown.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(unknown.jsonPath().getString("message")).isEqualTo(ResultCode.SHARE_INVITE_NOT_FOUND.getMessage());
        assertThat(blank.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    }

    @DisplayName("초대를 수락하면 멤버가 되고, 이미 멤버면 두 번 들어가지 않고 그대로 성공한다.")
    @Test
    void whenAccept_thenJoinedIdempotently() {
        String token = 초대_링크(admin, groupId).jsonPath().getString("data.token");

        ExtractableResponse<Response> first = 참여(stranger, token);
        ExtractableResponse<Response> again = 참여(stranger, token);

        assertThat(first.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(first.jsonPath().getString("data.myRole")).isEqualTo("MEMBER");
        assertThat(again.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(again.jsonPath().getInt("data.memberCount")).isEqualTo(3);
    }

    @DisplayName("끊은 링크와 기간이 지난 링크는 수락할 수 없고 이유를 따로 알려준다.")
    @Test
    void whenAcceptRevokedOrExpired_thenGone() {
        ExtractableResponse<Response> invite = 초대_링크(admin, groupId);
        int revoke = 요청(admin).when()
                .delete(GROUPS + "/" + groupId + "/invites/" + invite.jsonPath().getLong("data.inviteId"))
                .then().extract().statusCode();
        InviteToken expired = InviteToken.issue();
        inviteRepository.save(ShareGroupInvite.builder().groupId(groupId).tokenHash(expired.hash()).createdBy(admin)
                .expiresAt(LocalDateTime.now(ClockConfig.SERVICE_ZONE).minusSeconds(1)).build());

        ExtractableResponse<Response> revoked = 참여(stranger, invite.jsonPath().getString("data.token"));
        ExtractableResponse<Response> late = 참여(stranger, expired.raw());

        assertThat(revoke).isEqualTo(HttpStatus.OK.value());
        assertThat(revoked.statusCode()).isEqualTo(HttpStatus.GONE.value());
        assertThat(revoked.jsonPath().getString("message")).isEqualTo(ResultCode.SHARE_INVITE_REVOKED.getMessage());
        assertThat(late.statusCode()).isEqualTo(HttpStatus.GONE.value());
        assertThat(late.jsonPath().getString("message")).isEqualTo(ResultCode.SHARE_INVITE_EXPIRED.getMessage());
    }

    @DisplayName("10명이 찬 그룹에는 더 들어올 수 없다.")
    @Test
    void whenGroupFull_thenConflict() {
        String token = 초대_링크(admin, groupId).jsonPath().getString("data.token");
        for (int i = 3; i <= 10; i++) {
            assertThat(참여(가입("full-" + i + "@moneyminder.com"), token).statusCode())
                    .isEqualTo(HttpStatus.OK.value());
        }

        ExtractableResponse<Response> preview = 미리보기(stranger, token);
        ExtractableResponse<Response> eleventh = 참여(stranger, token);

        assertThat(preview.jsonPath().getBoolean("data.full")).isTrue();
        assertThat(eleventh.statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
        assertThat(eleventh.jsonPath().getString("message")).isEqualTo(ResultCode.SHARE_GROUP_FULL.getMessage());
    }

    @DisplayName("관리자가 나가면 가장 오래된 멤버가 관리자가 된다.")
    @Test
    void whenAdminLeaves_thenHandover() {
        int leave = 요청(admin).when().delete(GROUPS + "/" + groupId + "/members/me").then().extract()
                .statusCode();

        ExtractableResponse<Response> summary = 요청(member).when().get(GROUPS + "/" + groupId).then().extract();
        int adminSees = 요청(admin).when().get(GROUPS + "/" + groupId).then().extract().statusCode();

        assertThat(leave).isEqualTo(HttpStatus.OK.value());
        assertThat(summary.jsonPath().getString("data.myRole")).isEqualTo("ADMIN");
        assertThat(summary.jsonPath().getInt("data.memberCount")).isEqualTo(1);
        assertThat(adminSees).isEqualTo(HttpStatus.NOT_FOUND.value());
    }

    @DisplayName("관리자는 멤버를 내보낸다. 멤버가 아닌 사람은 내보낼 수 없다.")
    @Test
    void whenAdminKicks_thenMemberRemoved() {
        int kick = 요청(admin).when().delete(GROUPS + "/" + groupId + "/members/" + member).then().extract()
                .statusCode();
        ExtractableResponse<Response> notMember = 요청(admin).when()
                .delete(GROUPS + "/" + groupId + "/members/" + stranger).then().extract();

        assertThat(kick).isEqualTo(HttpStatus.OK.value());
        assertThat(요청(member).when().get(GROUPS + "/" + groupId).then().extract().statusCode())
                .isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(notMember.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(notMember.jsonPath().getString("message"))
                .isEqualTo(ResultCode.SHARE_GROUP_MEMBER_NOT_FOUND.getMessage());
    }

    @DisplayName("관리자가 자기 식별자로 내보내기를 부르면 나가기를 쓰라고 답하고 그룹은 그대로다.")
    @Test
    void whenAdminKicksSelf_thenBadRequest() {
        ExtractableResponse<Response> self = 요청(admin).when()
                .delete(GROUPS + "/" + groupId + "/members/" + admin).then().extract();

        assertThat(self.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(self.jsonPath().getString("message"))
                .isEqualTo(ResultCode.SHARE_GROUP_CANNOT_KICK_SELF.getMessage());
        assertThat(요청(admin).when().get(GROUPS + "/" + groupId).then().extract().jsonPath().getInt("data.memberCount"))
                .isEqualTo(2);
    }

    @DisplayName("멤버는 나가기로 그룹에서 빠진다.")
    @Test
    void whenMemberLeaves_thenGone() {
        int leave = 요청(member).when().delete(GROUPS + "/" + groupId + "/members/me").then().extract().statusCode();

        assertThat(leave).isEqualTo(HttpStatus.OK.value());
        assertThat(요청(member).when().get(GROUPS).then().extract().jsonPath().getList("data")).isEmpty();
        assertThat(요청(admin).when().get(GROUPS + "/" + groupId).then().extract().jsonPath().getInt("data.memberCount"))
                .isEqualTo(1);
    }

    @DisplayName("게스트가 낸 확인표와 새 계정의 토큰이 함께 있으면 게스트의 그룹이 관리자까지 새 계정으로 옮겨 간다.")
    @Test
    void whenGuestTicketAndAccount_thenGroupsMove() {
        Long guest = 가입("device-1@moneyminder.local");
        long founded = 그룹_만들기(guest, "여행").jsonPath().getLong("data.groupId");
        참여(guest, 초대_링크(admin, groupId).jsonPath().getString("data.token"));

        int moved = 옮기기(stranger, 확인표(guest)).statusCode();

        assertThat(moved).isEqualTo(HttpStatus.OK.value());
        assertThat(요청(stranger).when().get(GROUPS + "/" + founded).then().extract().jsonPath()
                .getString("data.myRole")).isEqualTo("ADMIN");
        assertThat(요청(stranger).when().get(GROUPS + "/" + groupId).then().extract().jsonPath()
                .getInt("data.memberCount")).isEqualTo(3);
        assertThat(요청(guest).when().get(GROUPS).then().extract().jsonPath().getList("data")).isEmpty();
    }

    @DisplayName("틀리거나 이미 쓴 확인표, 게스트가 아닌 사람의 확인표로는 그룹을 옮기지 못한다.")
    @Test
    void whenTicketNotProven_thenGroupsStay() {
        Long guest = 가입("device-2@moneyminder.local");
        String used = 확인표(guest);
        옮기기(stranger, used);

        assertThat(옮기기(stranger, "nope").statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(옮기기(stranger, used).statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(옮기기(stranger, 확인표(admin)).statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(요청(admin).when().get(GROUPS + "/" + groupId).then().extract().jsonPath()
                .getString("data.myRole")).isEqualTo("ADMIN");
    }

    @DisplayName("게스트의 확인표만 있고 새 계정의 토큰이 없으면 옮기지 못하고, 확인표도 그대로 남는다.")
    @Test
    void whenNoAccountToken_thenGroupsStay() {
        Long guest = 가입("device-3@moneyminder.local");
        long founded = 그룹_만들기(guest, "여행").jsonPath().getLong("data.groupId");
        String ticket = 확인표(guest);

        for (Map<String, String> headers : List.of(Map.<String, String>of(), Map.of("Authorization", "Bearer nope"))) {
            assertThat(RestAssured.given().headers(headers).contentType(ContentType.JSON)
                    .body(Map.of("ticket", ticket)).when().post("/api/v1/share-group-transfers").statusCode())
                    .isEqualTo(HttpStatus.UNAUTHORIZED.value());
        }

        assertThat(요청(guest).when().get(GROUPS + "/" + founded).then().extract().jsonPath()
                .getString("data.myRole")).isEqualTo("ADMIN");
        assertThat(옮기기(stranger, ticket).statusCode()).isEqualTo(HttpStatus.OK.value());
    }

    private String 확인표(Long userId) {
        return 요청(userId).when().post("/api/v1/auth/link-ticket").then().extract().jsonPath()
                .getString("data.ticket");
    }

    private ExtractableResponse<Response> 옮기기(Long userId, String ticket) {
        return 요청(userId).body(Map.of("ticket", ticket)).when().post("/api/v1/share-group-transfers").then()
                .extract();
    }

    private Long 가입(String email) {
        return userRepository.save(User.normalCreate(email, "가입자", "hashed")).getId();
    }

    private ExtractableResponse<Response> 그룹_만들기(Long userId, String name) {
        return 요청(userId).body(Map.of("name", name)).when().post(GROUPS).then().extract();
    }

    private ExtractableResponse<Response> 초대_링크(Long userId, long groupId) {
        return 요청(userId).when().post(GROUPS + "/" + groupId + "/invites").then().extract();
    }

    private ExtractableResponse<Response> 미리보기(Long userId, String token) {
        return 요청(userId).body(Map.of("token", token)).when().post(PREVIEWS).then().extract();
    }

    private ExtractableResponse<Response> 참여(Long userId, String token) {
        return 요청(userId).body(Map.of("token", token)).when().post(ACCEPTANCES).then().extract();
    }

    private RequestSpecification 요청(Long userId) {
        return RestAssured.given()
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .contentType(ContentType.JSON);
    }
}
