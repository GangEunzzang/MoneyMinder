package com.moneyminder.domain.invest.plan;

import static com.moneyminder.domain.invest.plan.SavingsPlanTestHelper.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertAll;

import com.moneyminder.AuthHelper;
import com.moneyminder.ControllerTest;
import com.moneyminder.SeedData;
import com.moneyminder.domain.invest.plan.adapter.in.web.dto.SavingsPlanPatchReq;
import com.moneyminder.domain.invest.plan.adapter.in.web.dto.SavingsPlanSaveReq;
import io.restassured.RestAssured;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.time.Year;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;

public class SavingsPlanControllerTest extends ControllerTest {

    private static final Long USER_A = 1L;
    private static final Long USER_B = 2L;
    private static final int THIS_YEAR = Year.now().getValue();

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private SeedData seedData;

    @BeforeEach
    void seed() {
        seedData.loadInvestSeed();
    }

    private int rowsOf(String table) {
        return jdbcTemplate.queryForObject("select count(*) from " + table, Integer.class);
    }

    private int statusOf(SavingsPlanSaveReq request) {
        return 계획_저장_요청(USER_A, request).statusCode();
    }

    @DisplayName("토큰이 없으면 조회도 저장도 401 을 준다.")
    @Test
    void whenNoToken_thenUnauthorized() {
        assertAll(
                () -> assertThat(토큰_없이_계획_조회_요청().statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value()),
                () -> assertThat(토큰_없이_계획_저장_요청(계획_저장_요청_빌더().build()).statusCode())
                        .isEqualTo(HttpStatus.UNAUTHORIZED.value())
        );
    }

    @DisplayName("계획이 없으면 기본값을 돌려주되 저장하지는 않는다.")
    @Test
    void whenNoPlan_thenDefaultsWithoutInsert() {
        ExtractableResponse<Response> response = 계획_조회_요청(USER_A);

        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getInt("data.emergencyMonths")).isEqualTo(3),
                () -> assertThat(response.jsonPath().getLong("data.emergencySaved")).isZero(),
                () -> assertThat(response.jsonPath().getString("data.portfolioType")).isEqualTo("BALANCED"),
                () -> assertThat(response.jsonPath().getLong("data.pensionPaid")).isZero(),
                () -> assertThat(response.jsonPath().getInt("data.pensionYear")).isEqualTo(THIS_YEAR),
                () -> assertThat(response.jsonPath().getList("data.allocations")).isEmpty(),
                () -> assertThat(rowsOf("savings_plan")).isZero()
        );
    }

    @DisplayName("저장한 계획은 보낸 순서 그대로 돌아온다.")
    @Test
    void whenSave_thenReturnedInSentOrder() {
        // when
        ExtractableResponse<Response> saved = 계획_저장_요청(USER_A, 계획_저장_요청_빌더().build());
        ExtractableResponse<Response> found = 계획_조회_요청(USER_A);

        // then
        assertAll(
                () -> assertThat(saved.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(found.jsonPath().getInt("data.emergencyMonths")).isEqualTo(4),
                () -> assertThat(found.jsonPath().getLong("data.emergencySaved")).isEqualTo(1_500_000),
                () -> assertThat(found.jsonPath().getString("data.portfolioType")).isEqualTo("GROWTH"),
                () -> assertThat(found.jsonPath().getLong("data.pensionPaid")).isEqualTo(3_000_000),
                () -> assertThat(found.jsonPath().getInt("data.pensionYear")).isEqualTo(THIS_YEAR),
                () -> assertThat(found.jsonPath().getList("data.allocations.productCode", String.class))
                        .containsExactly("pension", "isa", "etf-global"),
                () -> assertThat(found.jsonPath().getString("data.allocations[2].label")).isEqualTo("해외 지수 ETF"),
                () -> assertThat(found.jsonPath().getLong("data.allocations[0].amount")).isEqualTo(500_000),
                () -> assertThat(found.jsonPath().getMap("data")).isEqualTo(saved.jsonPath().getMap("data"))
        );
    }

    @DisplayName("다시 저장하면 계획과 배분이 통째로 갈린다.")
    @Test
    void whenSaveAgain_thenReplaced() {
        // given
        계획_저장_요청(USER_A, 계획_저장_요청_빌더().build());

        // when
        ExtractableResponse<Response> response = 계획_저장_요청(USER_A, 계획_저장_요청_빌더()
                .emergencyMonths(6)
                .portfolioType("STABLE")
                .allocations(List.of(배분("isa", "ISA", 700_000), 배분("parking", "파킹통장", 100_000)))
                .build());

        // then
        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(계획_조회_요청(USER_A).jsonPath().getList("data.allocations.productCode", String.class))
                        .containsExactly("isa", "parking"),
                () -> assertThat(계획_조회_요청(USER_A).jsonPath().getLong("data.allocations[0].amount"))
                        .isEqualTo(700_000),
                () -> assertThat(계획_조회_요청(USER_A).jsonPath().getInt("data.emergencyMonths")).isEqualTo(6),
                () -> assertThat(rowsOf("savings_plan")).isEqualTo(1),
                () -> assertThat(rowsOf("savings_allocation")).isEqualTo(2)
        );
    }

    @DisplayName("배분을 비워 저장할 수 있다.")
    @Test
    void whenSaveWithoutAllocations_thenEmptied() {
        // given
        계획_저장_요청(USER_A, 계획_저장_요청_빌더().build());

        // when
        ExtractableResponse<Response> response = 계획_저장_요청(USER_A,
                계획_저장_요청_빌더().allocations(List.of()).build());

        // then
        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getList("data.allocations")).isEmpty(),
                () -> assertThat(rowsOf("savings_allocation")).isZero()
        );
    }

    @DisplayName("목록에 없는 상품 코드는 400 을 주고, 앱에 처음부터 있는 비상금 · 저축 · 투자 줄은 받는다.")
    @Test
    void whenUnknownProduct_thenBadRequest() {
        assertAll(
                () -> assertThat(statusOf(계획_저장_요청_빌더()
                        .allocations(List.of(배분("zzz", "없는 상품", 1_000))).build()))
                        .isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(rowsOf("savings_allocation")).isZero(),
                () -> assertThat(statusOf(계획_저장_요청_빌더()
                        .allocations(List.of(배분("emergency", "비상금", 100_000), 배분("saving", "저축", 50_000),
                                배분("invest", "투자", 30_000), 배분("isa", "ISA", 1_000))).build()))
                        .isEqualTo(HttpStatus.OK.value())
        );
    }

    @DisplayName("규칙을 벗어난 계획은 400 을 주고 저장하지 않는다.")
    @Test
    void whenInvalid_thenBadRequest() {
        List<SavingsPlanSaveReq.Allocation> tooMany = IntStream.range(0, 21)
                .mapToObj(index -> 배분("product-" + index, "상품", 1_000))
                .toList();

        assertAll(
                () -> assertThat(statusOf(계획_저장_요청_빌더().emergencyMonths(0).build()))
                        .isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(statusOf(계획_저장_요청_빌더().emergencyMonths(13).build()))
                        .isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(statusOf(계획_저장_요청_빌더().emergencySaved(-1L).build()))
                        .isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(statusOf(계획_저장_요청_빌더().pensionPaid(18_000_001L).build()))
                        .isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(statusOf(계획_저장_요청_빌더().portfolioType("AGGRESSIVE").build()))
                        .isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(statusOf(계획_저장_요청_빌더().allocations(tooMany).build()))
                        .isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(statusOf(계획_저장_요청_빌더()
                        .allocations(List.of(배분("isa", "ISA", 1_000), 배분("isa", "ISA 둘", 1_000))).build()))
                        .isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(statusOf(계획_저장_요청_빌더().allocations(List.of(배분("isa", "ISA", -1))).build()))
                        .isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(statusOf(계획_저장_요청_빌더()
                        .allocations(List.of(배분("isa", "가".repeat(41), 1_000))).build()))
                        .isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(statusOf(계획_저장_요청_빌더().allocations(null).build()))
                        .isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(rowsOf("savings_plan")).isZero(),
                () -> assertThat(rowsOf("savings_allocation")).isZero()
        );
    }

    @DisplayName("지난해 연금 납입액을 보내도 올해 조회에서는 0원으로 나온다.")
    @Test
    void whenPensionYearIsOld_thenReportedAsZero() {
        // given
        계획_저장_요청(USER_A, 계획_저장_요청_빌더().pensionPaid(6_000_000L).pensionYear(THIS_YEAR - 1).build());

        // when
        ExtractableResponse<Response> response = 계획_조회_요청(USER_A);

        // then
        assertAll(
                () -> assertThat(response.jsonPath().getLong("data.pensionPaid")).isZero(),
                () -> assertThat(response.jsonPath().getInt("data.pensionYear")).isEqualTo(THIS_YEAR)
        );
    }

    @DisplayName("저장돼 있던 납입액이 해를 넘기면 조회에서 0원으로 나온다.")
    @Test
    void whenStoredPensionYearIsOld_thenReportedAsZero() {
        // given
        계획_저장_요청(USER_A, 계획_저장_요청_빌더().pensionPaid(6_000_000L).build());
        jdbcTemplate.update("update savings_plan set pension_year = ?", THIS_YEAR - 1);

        // when
        ExtractableResponse<Response> response = 계획_조회_요청(USER_A);

        // then
        assertAll(
                () -> assertThat(response.jsonPath().getLong("data.pensionPaid")).isZero(),
                () -> assertThat(response.jsonPath().getInt("data.pensionYear")).isEqualTo(THIS_YEAR),
                () -> assertThat(jdbcTemplate.queryForObject("select pension_paid from savings_plan", Long.class))
                        .isEqualTo(6_000_000L)
        );
    }

    @DisplayName("숫자 자리에 글자가 오면 500 이 아니라 400 이다.")
    @Test
    void whenWrongJsonType_thenBadRequest() {
        ExtractableResponse<Response> response = RestAssured.given()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(USER_A))
                .body("{\"emergencyMonths\":\"셋\"}")
                .when()
                .put("/api/v1/savings-plans")
                .then()
                .extract();

        assertThat(response.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    }

    @DisplayName("남의 계획은 보이지 않고, 내가 저장해도 남의 것은 그대로다.")
    @Test
    void whenOtherUser_thenIsolated() {
        // given
        계획_저장_요청(USER_A, 계획_저장_요청_빌더().build());

        // when
        ExtractableResponse<Response> beforeSave = 계획_조회_요청(USER_B);
        계획_저장_요청(USER_B, 계획_저장_요청_빌더().emergencyMonths(5)
                .allocations(List.of(배분("stock", "개별 주식", 50_000))).build());

        // then
        assertAll(
                () -> assertThat(beforeSave.jsonPath().getInt("data.emergencyMonths")).isEqualTo(3),
                () -> assertThat(beforeSave.jsonPath().getList("data.allocations")).isEmpty(),
                () -> assertThat(계획_조회_요청(USER_A).jsonPath().getList("data.allocations")).hasSize(3),
                () -> assertThat(계획_조회_요청(USER_A).jsonPath().getInt("data.emergencyMonths")).isEqualTo(4),
                () -> assertThat(계획_조회_요청(USER_B).jsonPath().getList("data.allocations.productCode", String.class))
                        .containsExactly("stock")
        );
    }

    @DisplayName("일부만 고치면 보내지 않은 칸과 배분은 그대로다.")
    @Test
    void whenPatch_thenOthersKept() {
        // given
        계획_저장_요청(USER_A, 계획_저장_요청_빌더().build());

        // when
        ExtractableResponse<Response> response = 계획_부분_수정_요청(USER_A,
                SavingsPlanPatchReq.builder().emergencyMonths(12).build());

        // then
        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getInt("data.emergencyMonths")).isEqualTo(12),
                () -> assertThat(response.jsonPath().getLong("data.emergencySaved")).isEqualTo(1_500_000),
                () -> assertThat(response.jsonPath().getString("data.portfolioType")).isEqualTo("GROWTH"),
                () -> assertThat(response.jsonPath().getLong("data.pensionPaid")).isEqualTo(3_000_000),
                () -> assertThat(response.jsonPath().getList("data.allocations.productCode", String.class))
                        .containsExactly("pension", "isa", "etf-global"),
                () -> assertThat(계획_조회_요청(USER_A).jsonPath().getMap("data"))
                        .isEqualTo(response.jsonPath().getMap("data"))
        );
    }

    @DisplayName("계획이 없으면 기본값 위에 보낸 칸만 얹어 만든다.")
    @Test
    void whenPatchWithoutPlan_thenCreatedOnDefaults() {
        ExtractableResponse<Response> response = 계획_부분_수정_요청(USER_A, SavingsPlanPatchReq.builder()
                .allocations(List.of(배분("isa", "ISA", 1_000))).build());

        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getInt("data.emergencyMonths")).isEqualTo(3),
                () -> assertThat(response.jsonPath().getLong("data.allocations[0].amount")).isEqualTo(1_000),
                () -> assertThat(rowsOf("savings_plan")).isEqualTo(1)
        );
    }

    @DisplayName("지난해에 넣은 돈을 뒤늦게 올려도 올해 넣은 돈을 덮지 않는다.")
    @Test
    void whenPatchOldPension_thenThisYearKept() {
        // given
        계획_저장_요청(USER_A, 계획_저장_요청_빌더().build());

        // when
        ExtractableResponse<Response> response = 계획_부분_수정_요청(USER_A, SavingsPlanPatchReq.builder()
                .pensionPaid(9_000_000L).pensionYear(THIS_YEAR - 1).build());

        // then
        assertAll(
                () -> assertThat(response.jsonPath().getLong("data.pensionPaid")).isEqualTo(3_000_000),
                () -> assertThat(response.jsonPath().getInt("data.pensionYear")).isEqualTo(THIS_YEAR)
        );
    }

    @DisplayName("일부 수정도 없는 상품과 범위를 벗어난 값은 400 이다.")
    @Test
    void whenInvalidPatch_thenBadRequest() {
        assertAll(
                () -> assertThat(계획_부분_수정_요청(USER_A, SavingsPlanPatchReq.builder()
                        .allocations(List.of(배분("zzz", "없는 상품", 1_000))).build()).statusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(계획_부분_수정_요청(USER_A,
                        SavingsPlanPatchReq.builder().emergencyMonths(13).build()).statusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(rowsOf("savings_plan")).isZero()
        );
    }
}
