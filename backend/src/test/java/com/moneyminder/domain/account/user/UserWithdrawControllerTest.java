package com.moneyminder.domain.account.user;

import static com.moneyminder.domain.invest.plan.SavingsPlanTestHelper.계획_저장_요청;
import static com.moneyminder.domain.invest.plan.SavingsPlanTestHelper.계획_저장_요청_빌더;
import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.ControllerTest;
import com.moneyminder.SeedData;
import com.moneyminder.domain.account.auth.adapter.out.persistence.redis.repository.WithdrawnUserRedisRepository;
import com.moneyminder.domain.account.auth.application.port.out.AppleCredentialRepository;
import com.moneyminder.domain.invest.profile.application.port.out.InvestProfileRepository;
import com.moneyminder.domain.invest.profile.domain.InvestProfile;
import com.moneyminder.domain.invest.profile.domain.type.WorkType;
import com.moneyminder.domain.ledger.accountbook.application.port.out.AccountBookRepository;
import com.moneyminder.domain.ledger.accountbook.domain.AccountBook;
import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import com.moneyminder.domain.ledger.asset.application.port.in.AssetUseCase;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.request.AssetServiceCreateReq;
import com.moneyminder.domain.ledger.asset.domain.type.AssetKind;
import com.moneyminder.domain.ledger.budget.application.port.out.BudgetRepository;
import com.moneyminder.domain.ledger.budget.domain.Budget;
import com.moneyminder.domain.ledger.category.application.port.out.CategoryRepository;
import com.moneyminder.domain.ledger.category.domain.Category;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import com.moneyminder.domain.ledger.paymentmethod.application.port.out.PaymentMethodRepository;
import com.moneyminder.domain.ledger.paymentmethod.domain.PaymentMethod;
import com.moneyminder.domain.ledger.paymentmethod.domain.type.PaymentKind;
import com.moneyminder.domain.ledger.recurring.application.port.out.RecurringRepository;
import com.moneyminder.domain.ledger.recurring.domain.Recurring;
import com.moneyminder.domain.mission.challenge.application.port.out.MissionRepository;
import com.moneyminder.domain.mission.challenge.domain.Mission;
import com.moneyminder.domain.mission.challenge.domain.MissionChange;
import com.moneyminder.domain.mission.challenge.domain.type.MissionPeriod;
import com.moneyminder.domain.mission.mark.application.port.out.MissionMarkRepository;
import com.moneyminder.domain.mission.mark.domain.MissionMark;
import com.moneyminder.domain.mission.mark.domain.type.MarkKind;
import com.moneyminder.domain.mission.reminder.application.port.out.MissionReminderRepository;
import com.moneyminder.domain.mission.reminder.domain.MissionReminder;
import com.moneyminder.domain.platform.notification.application.port.out.DeviceTokenRepository;
import com.moneyminder.domain.platform.notification.domain.DeviceToken;
import com.moneyminder.domain.platform.notification.domain.type.DevicePlatform;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupQuery;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.ShareInviteUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceReadReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceTokenReq;
import com.moneyminder.domain.sharing.group.domain.type.ShareGroupRole;
import com.moneyminder.domain.sharing.share.application.port.in.AssetShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.AutoShareRuleUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AssetShareServiceGroupReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceTurnOnReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceShareReq;
import com.moneyminder.global.exception.ResultCode;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.math.BigInteger;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;

class UserWithdrawControllerTest extends ControllerTest {

    private static final String PASSWORD = "비밀번호1234";
    private static final String LEAVER = "leaver@moneyminder.com";
    private static final String STAYER = "stayer@moneyminder.com";

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private SeedData seedData;

    @BeforeEach
    void seed() {
        seedData.loadInvestSeed();
    }

    @Autowired
    private WithdrawnUserRedisRepository withdrawnUserRedisRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private PaymentMethodRepository paymentMethodRepository;

    @Autowired
    private AccountBookRepository accountBookRepository;

    @Autowired
    private BudgetRepository budgetRepository;

    @Autowired
    private RecurringRepository recurringRepository;

    @Autowired
    private MissionRepository missionRepository;

    @Autowired
    private MissionMarkRepository missionMarkRepository;

    @Autowired
    private MissionReminderRepository missionReminderRepository;

    @Autowired
    private DeviceTokenRepository deviceTokenRepository;

    @Autowired
    private InvestProfileRepository investProfileRepository;

    @Autowired
    private AppleCredentialRepository appleCredentialRepository;

    @Autowired
    private ShareGroupUseCase shareGroupUseCase;

    @Autowired
    private ShareGroupQuery shareGroupQuery;

    @Autowired
    private ShareInviteUseCase shareInviteUseCase;

    @Autowired
    private RecordShareUseCase recordShareUseCase;

    @Autowired
    private AutoShareRuleUseCase autoShareRuleUseCase;

    @Autowired
    private AssetUseCase assetUseCase;

    @Autowired
    private AssetShareUseCase assetShareUseCase;

    // 테스트는 사용자 id 를 1 부터 다시 쓴다. 탈퇴 표시가 남으면 다음 테스트의 1번 사용자가 막힌다
    @AfterEach
    void forgetWithdrawnUsers() {
        withdrawnUserRedisRepository.deleteAll();
    }

    @DisplayName("탈퇴하면 그 사용자의 행이 모든 소유 테이블에서 사라지고 다른 사용자와 기본 카테고리는 남는다.")
    @Test
    void whenWithdraw_thenOnlyOwnRowsGone() {
        Long leaver = 가입하고_데이터를_채운다(LEAVER);
        Long stayer = 가입하고_데이터를_채운다(STAYER);
        categoryRepository.save(Category.defaultCategory());
        List<String> ownedTables = 소유_테이블();
        Map<String, Integer> stayerBefore = 행_수(ownedTables, stayer);

        assertThat(행_수(ownedTables, leaver).values()).allMatch(count -> count > 0);
        assertThat(stayerBefore.values()).allMatch(count -> count > 0);

        int status = 탈퇴(로그인(LEAVER).jsonPath().getString("data.accessToken")).statusCode();

        assertThat(status).isEqualTo(HttpStatus.OK.value());
        assertThat(행_수(ownedTables, leaver).values()).containsOnly(0);
        assertThat(행_수(ownedTables, stayer)).isEqualTo(stayerBefore);
        assertThat(count("select count(*) from users where id = ?", leaver)).isZero();
        assertThat(count("select count(*) from users where id = ?", stayer)).isEqualTo(1);
        assertThat(count("select count(*) from category where user_id = 0")).isEqualTo(1);
        assertThat(count("select count(*) from savings_allocation")).isEqualTo(3);
    }

    @DisplayName("관리자가 탈퇴하면 남은 멤버가 관리자가 되고, 혼자 있던 그룹은 지운 것으로 표시된다.")
    @Test
    void whenAdminWithdraws_thenGroupsHandedOverOrClosed() {
        Long leaver = 가입하고_데이터를_채운다(LEAVER);
        Long stayer = 가입하고_데이터를_채운다(STAYER);
        Long sharedGroupId = 그룹_만들기(leaver, "같이 쓰는 그룹");
        String token = shareInviteUseCase.create(ShareInviteServiceCreateReq.builder()
                .groupId(sharedGroupId).userId(leaver).build()).token();
        shareInviteUseCase.accept(ShareInviteServiceTokenReq.builder().userId(stayer).token(token).build());

        탈퇴(로그인(LEAVER).jsonPath().getString("data.accessToken"));

        assertThat(shareGroupQuery.getSummary(ShareGroupServiceReadReq.builder()
                .groupId(sharedGroupId).userId(stayer).build()).myRole()).isEqualTo(ShareGroupRole.ADMIN);
        assertThat(count("select count(*) from share_group where created_by = ? and is_deleted = false", leaver))
                .isEqualTo(1);
        assertThat(count("select count(*) from share_group where created_by = ? and is_deleted = true", leaver))
                .isEqualTo(1);
    }

    @DisplayName("탈퇴한 뒤에는 전에 받은 액세스 토큰과 리프레시 토큰이 모두 거절된다.")
    @Test
    void whenWithdraw_thenOldTokensRejected() {
        가입(LEAVER);
        ExtractableResponse<Response> login = 로그인(LEAVER);
        String accessToken = login.jsonPath().getString("data.accessToken");
        String refreshToken = login.jsonPath().getString("data.refreshToken");

        탈퇴(accessToken);

        int withOldAccess = RestAssured.given().header("Authorization", "Bearer " + accessToken)
                .when().get("/api/v1/payment-methods")
                .then().extract().statusCode();
        int reissue = 재발급(refreshToken).statusCode();

        assertThat(withOldAccess).isEqualTo(HttpStatus.UNAUTHORIZED.value());
        assertThat(reissue).isEqualTo(HttpStatus.UNAUTHORIZED.value());
        assertThat(탈퇴(accessToken).jsonPath().getInt("code")).isEqualTo(ResultCode.USER_WITHDRAWN.getCode());
    }

    @DisplayName("탈퇴한 이메일로 다시 가입하면 빈 계정으로 시작한다.")
    @Test
    void whenSignupAgainAfterWithdraw_thenStartsEmpty() {
        가입하고_데이터를_채운다(LEAVER);
        탈퇴(로그인(LEAVER).jsonPath().getString("data.accessToken"));

        int signup = 가입(LEAVER).statusCode();
        ExtractableResponse<Response> list = RestAssured.given()
                .header("Authorization", "Bearer " + 로그인(LEAVER).jsonPath().getString("data.accessToken"))
                .when().get("/api/v1/payment-methods")
                .then().extract();

        assertThat(signup).isEqualTo(HttpStatus.OK.value());
        assertThat(list.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(list.jsonPath().getList("data")).isEmpty();
    }

    @DisplayName("토큰 없이는 탈퇴할 수 없다.")
    @Test
    void whenWithdrawWithoutToken_thenUnauthorized() {
        int status = RestAssured.given().when().delete("/api/v1/users/me").then().extract().statusCode();

        assertThat(status).isEqualTo(HttpStatus.UNAUTHORIZED.value());
    }

    @DisplayName("로그아웃하면 그 리프레시 토큰으로는 재발급받지 못하고 다른 기기의 토큰은 남는다.")
    @Test
    void whenLogout_thenOnlyThatRefreshTokenDiscarded() {
        가입(LEAVER);
        ExtractableResponse<Response> phone = 로그인(LEAVER);
        String otherDeviceRefreshToken = 로그인(LEAVER).jsonPath().getString("data.refreshToken");

        int status = 로그아웃(phone.jsonPath().getString("data.accessToken"),
                phone.jsonPath().getString("data.refreshToken")).statusCode();

        assertThat(status).isEqualTo(HttpStatus.OK.value());
        assertThat(재발급(phone.jsonPath().getString("data.refreshToken")).statusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED.value());
        assertThat(재발급(otherDeviceRefreshToken).statusCode()).isEqualTo(HttpStatus.OK.value());
    }

    @DisplayName("남의 리프레시 토큰을 넣어 로그아웃해도 그 토큰은 지워지지 않는다.")
    @Test
    void whenLogoutWithOthersRefreshToken_thenKept() {
        가입(LEAVER);
        가입(STAYER);
        String stayerRefreshToken = 로그인(STAYER).jsonPath().getString("data.refreshToken");

        int status = 로그아웃(로그인(LEAVER).jsonPath().getString("data.accessToken"), stayerRefreshToken).statusCode();

        assertThat(status).isEqualTo(HttpStatus.OK.value());
        assertThat(재발급(stayerRefreshToken).statusCode()).isEqualTo(HttpStatus.OK.value());
    }

    private Long 가입하고_데이터를_채운다(String email) {
        가입(email);
        Long userId = jdbcTemplate.queryForObject("select id from users where email = ?", Long.class, email);
        String categoryCode = categoryRepository
                .save(Category.create("내 카테고리", CategoryType.EXPENSE, "설명", userId, null, null, null))
                .getCategoryCode();
        Long paymentMethodId = paymentMethodRepository
                .save(PaymentMethod.create(userId, "신한카드", PaymentKind.CARD, null, null, 0, "신한1234", null))
                .getId();
        Long accountId = accountBookRepository.save(지출(userId, categoryCode, paymentMethodId)).getAccountId();
        accountBookRepository.delete(accountBookRepository.save(지출(userId, categoryCode, paymentMethodId)));
        budgetRepository.save(Budget.builder().year(2026).month(12).userId(userId).categoryCode(categoryCode)
                .amount(BigInteger.valueOf(300_000)).build());
        recurringRepository.save(Recurring.create(userId, "월세", BigInteger.valueOf(500_000), 25, categoryCode,
                paymentMethodId, true, 3));
        missionRepository.save(Mission.start(userId, "NO_SPEND",
                new MissionChange(3, MissionPeriod.values()[0], List.of()), LocalDate.of(2026, 12, 1),
                LocalDate.of(2026, 12, 1)));
        missionMarkRepository.save(MissionMark.create(userId, MarkKind.BADGE, "first"));
        missionReminderRepository.save(MissionReminder.create(userId, 20));
        deviceTokenRepository.save(DeviceToken.register(userId, "device-token-" + userId, DevicePlatform.IOS));
        investProfileRepository.save(InvestProfile.create(userId, 1995, 40_000_000L, WorkType.EMPLOYEE, true, 2026));
        계획_저장_요청(userId, 계획_저장_요청_빌더().build());
        appleCredentialRepository.save(userId, "apple-refresh-" + userId);
        Long groupId = 그룹_만들기(userId, "혼자 쓰는 그룹");
        recordShareUseCase.share(RecordShareServiceShareReq.builder()
                .accountId(accountId).userId(userId).groupId(groupId).build());
        autoShareRuleUseCase.turnOn(AutoShareRuleServiceTurnOnReq.builder()
                .paymentMethodId(paymentMethodId).userId(userId).groupId(groupId).build());
        Long assetId = assetUseCase.create(AssetServiceCreateReq.builder().userId(userId).name("내 파킹통장")
                .amount(BigInteger.valueOf(1_240_000)).asOf(LocalDate.of(2026, 12, 1)).kind(AssetKind.BANK).build())
                .assetId();
        assetShareUseCase.share(AssetShareServiceGroupReq.builder()
                .assetId(assetId).userId(userId).groupId(groupId).build());
        return userId;
    }

    private Long 그룹_만들기(Long userId, String name) {
        return shareGroupUseCase.create(ShareGroupServiceCreateReq.builder().userId(userId).name(name).build())
                .groupId();
    }

    private AccountBook 지출(Long userId, String categoryCode, Long paymentMethodId) {
        return AccountBook.autoRecordOf(userId, categoryCode, TransactionType.EXPENSE, BigInteger.valueOf(4_500),
                LocalDate.of(2026, 12, 6), "스타벅스", paymentMethodId, null);
    }

    private List<String> 소유_테이블() {
        return jdbcTemplate.queryForList(
                "select table_name from information_schema.columns where lower(column_name) = 'user_id'"
                        + " and lower(table_schema) = 'public' order by table_name", String.class);
    }

    private Map<String, Integer> 행_수(List<String> tables, Long userId) {
        return tables.stream().collect(java.util.stream.Collectors.toMap(table -> table,
                table -> count("select count(*) from " + table + " where user_id = ?", userId)));
    }

    private int count(String sql, Object... args) {
        return jdbcTemplate.queryForObject(sql, Integer.class, args);
    }

    private ExtractableResponse<Response> 가입(String email) {
        return RestAssured.given().contentType(ContentType.JSON)
                .body(Map.of("email", email, "name", "가입자", "password", PASSWORD))
                .when().post("/api/v1/users/signup")
                .then().extract();
    }

    private ExtractableResponse<Response> 로그인(String email) {
        return RestAssured.given().contentType(ContentType.JSON)
                .body(Map.of("email", email, "password", PASSWORD))
                .when().post("/api/v1/users/login")
                .then().extract();
    }

    private ExtractableResponse<Response> 재발급(String refreshToken) {
        return RestAssured.given().contentType(ContentType.JSON)
                .body(Map.of("refreshToken", refreshToken))
                .when().post("/api/v1/auth/reissue")
                .then().extract();
    }

    private ExtractableResponse<Response> 로그아웃(String accessToken, String refreshToken) {
        return RestAssured.given().header("Authorization", "Bearer " + accessToken)
                .contentType(ContentType.JSON)
                .body(Map.of("refreshToken", refreshToken))
                .when().post("/api/v1/auth/logout")
                .then().extract();
    }

    private ExtractableResponse<Response> 탈퇴(String accessToken) {
        return RestAssured.given().header("Authorization", "Bearer " + accessToken)
                .when().delete("/api/v1/users/me")
                .then().extract();
    }
}
