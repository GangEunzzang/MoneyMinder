package com.moneyminder.domain.invest.policy;

import static com.moneyminder.domain.invest.policy.PolicyProductTestHelper.*;
import static com.moneyminder.domain.invest.profile.InvestProfileTestHelper.프로필_저장_요청;
import static com.moneyminder.domain.invest.profile.InvestProfileTestHelper.프로필_저장_요청_생성;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;
import static org.junit.jupiter.api.Assertions.assertAll;

import com.moneyminder.ControllerTest;
import com.moneyminder.SeedData;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.time.Year;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

public class PolicyProductControllerTest extends ControllerTest {

    private static final Long USER_A = 1L;
    private static final Long USER_B = 2L;
    private static final int THIS_YEAR = Year.now().getValue();

    @Autowired
    private SeedData seedData;

    @BeforeEach
    void seed() {
        seedData.loadInvestSeed();
    }

    @DisplayName("토큰이 없으면 401 을 준다.")
    @Test
    void whenNoToken_thenUnauthorized() {
        assertThat(토큰_없이_자격_조회_요청("youth").statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
    }

    @DisplayName("프로필이 없으면 상품 정보와 함께 입력이 필요하다고 답한다.")
    @Test
    void whenNoProfile_thenNeedInput() {
        ExtractableResponse<Response> response = 자격_조회_요청(USER_A, "youth");

        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getMap("data")).containsOnlyKeys(
                        "code", "name", "monthlyLimit", "months", "recruiting", "roundNote", "asOf", "source",
                        "profileEntered", "conditions", "contributionType", "contributionRate", "generalRate",
                        "preferredRate", "ageMin", "ageMax", "incomeMax", "generalIncomeMax", "preferredIncomeMax"),
                () -> assertThat(response.jsonPath().getInt("data.ageMin")).isEqualTo(19),
                () -> assertThat(response.jsonPath().getInt("data.ageMax")).isEqualTo(34),
                () -> assertThat(response.jsonPath().getLong("data.incomeMax")).isEqualTo(75_000_000),
                () -> assertThat(response.jsonPath().getLong("data.generalIncomeMax")).isEqualTo(60_000_000),
                () -> assertThat(response.jsonPath().getLong("data.preferredIncomeMax")).isEqualTo(36_000_000),
                () -> assertThat(response.jsonPath().getString("data.code")).isEqualTo("youth"),
                () -> assertThat(response.jsonPath().getString("data.name")).isEqualTo("청년미래적금"),
                () -> assertThat(response.jsonPath().getLong("data.monthlyLimit")).isEqualTo(500_000),
                () -> assertThat(response.jsonPath().getInt("data.months")).isEqualTo(36),
                () -> assertThat(response.jsonPath().getBoolean("data.recruiting")).isFalse(),
                () -> assertThat(response.jsonPath().getString("data.roundNote"))
                        .isEqualTo("3차 모집은 2027년 1분기 예정이에요"),
                () -> assertThat(response.jsonPath().getString("data.asOf")).isEqualTo("2026-12-06"),
                () -> assertThat(response.jsonPath().getString("data.source"))
                        .isEqualTo("금융위원회 2026년 9월 16일 보도자료"),
                () -> assertThat(response.jsonPath().getBoolean("data.profileEntered")).isFalse(),
                () -> assertThat(response.jsonPath().getList("data.conditions.key", String.class))
                        .containsExactly("AGE", "INCOME", "HOUSEHOLD"),
                () -> assertThat(response.jsonPath().getList("data.conditions.verdict", String.class))
                        .containsExactly("NEED_INPUT", "NEED_INPUT", "SELF_CHECK"),
                () -> assertThat(response.jsonPath().getString("data.contributionType")).isEqualTo("UNKNOWN"),
                () -> assertThat(response.jsonPath().getDouble("data.contributionRate")).isCloseTo(0.06, within(1e-9)),
                () -> assertThat(response.jsonPath().getDouble("data.generalRate")).isCloseTo(0.06, within(1e-9)),
                () -> assertThat(response.jsonPath().getDouble("data.preferredRate")).isCloseTo(0.12, within(1e-9))
        );
    }

    @DisplayName("중소기업에 다니는 청년이 소득 우대 구간이면 우대형으로 판정한다.")
    @Test
    void whenSmeYouth_thenPreferred() {
        // given
        프로필_저장_요청(USER_A, 프로필_저장_요청_생성(THIS_YEAR - 27, 34_000_000, "SME"));

        // when
        ExtractableResponse<Response> response = 자격_조회_요청(USER_A, "youth");

        // then
        assertAll(
                () -> assertThat(response.jsonPath().getBoolean("data.profileEntered")).isTrue(),
                () -> assertThat(response.jsonPath().getList("data.conditions.verdict", String.class))
                        .containsExactly("MET", "MET", "SELF_CHECK"),
                () -> assertThat(response.jsonPath().getString("data.contributionType")).isEqualTo("PREFERRED"),
                () -> assertThat(response.jsonPath().getDouble("data.contributionRate")).isCloseTo(0.12, within(1e-9))
        );
    }

    @DisplayName("나이가 넘으면 대상이 아니라고 판정한다.")
    @Test
    void whenTooOld_thenIneligible() {
        // given
        프로필_저장_요청(USER_A, 프로필_저장_요청_생성(THIS_YEAR - 40, 34_000_000, "EMPLOYEE"));

        // when
        ExtractableResponse<Response> response = 자격_조회_요청(USER_A, "youth");

        // then
        assertAll(
                () -> assertThat(response.jsonPath().getList("data.conditions.verdict", String.class))
                        .containsExactly("NOT_MET", "MET", "SELF_CHECK"),
                () -> assertThat(response.jsonPath().getString("data.contributionType")).isEqualTo("INELIGIBLE"),
                () -> assertThat(response.jsonPath().getDouble("data.contributionRate")).isZero()
        );
    }

    @DisplayName("남의 프로필로 판정하지 않는다.")
    @Test
    void whenOtherUserHasProfile_thenNotUsed() {
        // given
        프로필_저장_요청(USER_B, 프로필_저장_요청_생성(THIS_YEAR - 27, 34_000_000, "SME"));

        // when
        ExtractableResponse<Response> response = 자격_조회_요청(USER_A, "youth");

        // then
        assertAll(
                () -> assertThat(response.jsonPath().getBoolean("data.profileEntered")).isFalse(),
                () -> assertThat(response.jsonPath().getString("data.contributionType")).isEqualTo("UNKNOWN"),
                () -> assertThat(자격_조회_요청(USER_B, "youth").jsonPath().getString("data.contributionType"))
                        .isEqualTo("PREFERRED")
        );
    }

    @DisplayName("없는 상품 코드는 404 를 준다.")
    @Test
    void whenUnknownCode_thenNotFound() {
        assertThat(자격_조회_요청(USER_A, "nothing").statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
    }
}
