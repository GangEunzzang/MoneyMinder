package com.moneyminder.domain.invest.profile;

import static com.moneyminder.domain.invest.profile.InvestProfileTestHelper.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertAll;

import com.moneyminder.ControllerTest;
import com.moneyminder.domain.invest.profile.adapter.in.web.dto.InvestProfilePatchReq;
import com.moneyminder.domain.invest.profile.adapter.in.web.dto.InvestProfileSaveReq;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.time.Year;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;

public class InvestProfileControllerTest extends ControllerTest {

    private static final Long USER_A = 1L;
    private static final Long USER_B = 2L;
    private static final int THIS_YEAR = Year.now().getValue();

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @DisplayName("토큰이 없으면 조회도 저장도 401 을 준다.")
    @Test
    void whenNoToken_thenUnauthorized() {
        assertAll(
                () -> assertThat(토큰_없이_프로필_조회_요청().statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value()),
                () -> assertThat(토큰_없이_프로필_저장_요청(프로필_저장_요청_생성(1996, 40_000_000, "EMPLOYEE")).statusCode())
                        .isEqualTo(HttpStatus.UNAUTHORIZED.value())
        );
    }

    @DisplayName("프로필이 없으면 data 가 null 이다.")
    @Test
    void whenNoProfile_thenNullData() {
        ExtractableResponse<Response> response = 프로필_조회_요청(USER_A);

        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getMap("$")).containsKey("data"),
                () -> assertThat(response.jsonPath().<Object>get("data")).isNull()
        );
    }

    @DisplayName("프로필을 저장하면 나이와 함께 돌려주고, 다시 조회해도 같다.")
    @Test
    void whenSave_thenReturnedWithAge() {
        // when
        ExtractableResponse<Response> saved = 프로필_저장_요청(USER_A,
                프로필_저장_요청_생성(THIS_YEAR - 30, 40_000_000, "SME"));
        ExtractableResponse<Response> found = 프로필_조회_요청(USER_A);

        // then
        assertAll(
                () -> assertThat(saved.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(saved.jsonPath().getInt("data.birthYear")).isEqualTo(THIS_YEAR - 30),
                () -> assertThat(saved.jsonPath().getLong("data.annualSalary")).isEqualTo(40_000_000),
                () -> assertThat(saved.jsonPath().getString("data.workType")).isEqualTo("SME"),
                () -> assertThat(saved.jsonPath().getBoolean("data.homeless")).isTrue(),
                () -> assertThat(saved.jsonPath().getInt("data.age")).isEqualTo(30),
                () -> assertThat(found.jsonPath().getMap("data")).isEqualTo(saved.jsonPath().getMap("data"))
        );
    }

    @DisplayName("다시 저장하면 새 행을 만들지 않고 덮어쓴다.")
    @Test
    void whenSaveTwice_thenUpserted() {
        // given
        프로필_저장_요청(USER_A, 프로필_저장_요청_생성(1996, 40_000_000, "EMPLOYEE"));

        // when
        ExtractableResponse<Response> response = 프로필_저장_요청(USER_A,
                InvestProfileSaveReq.builder().birthYear(1990).annualSalary(10_000_000_000L).workType("SELF")
                        .homeless(false).build());

        // then
        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getInt("data.birthYear")).isEqualTo(1990),
                () -> assertThat(response.jsonPath().getLong("data.annualSalary")).isEqualTo(10_000_000_000L),
                () -> assertThat(response.jsonPath().getString("data.workType")).isEqualTo("SELF"),
                () -> assertThat(response.jsonPath().getBoolean("data.homeless")).isFalse(),
                () -> assertThat(jdbcTemplate.queryForObject("select count(*) from invest_profile", Integer.class))
                        .isEqualTo(1)
        );
    }

    @DisplayName("규칙을 벗어난 값은 400 을 주고 저장하지 않는다.")
    @Test
    void whenInvalid_thenBadRequest() {
        assertAll(
                () -> assertThat(프로필_저장_요청(USER_A, 프로필_저장_요청_생성(1899, 0, "NONE")).statusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(프로필_저장_요청(USER_A, 프로필_저장_요청_생성(THIS_YEAR + 1, 0, "NONE")).statusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(프로필_저장_요청(USER_A, 프로필_저장_요청_생성(1996, -1, "NONE")).statusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(프로필_저장_요청(USER_A, 프로필_저장_요청_생성(1996, 10_000_000_001L, "NONE"))
                        .statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(프로필_저장_요청(USER_A, 프로필_저장_요청_생성(1996, 0, "FREELANCER")).statusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(프로필_저장_요청(USER_A, InvestProfileSaveReq.builder().birthYear(1996).build())
                        .statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(jdbcTemplate.queryForObject("select count(*) from invest_profile", Integer.class))
                        .isZero()
        );
    }

    @DisplayName("남의 프로필은 보이지 않고, 내가 저장해도 남의 것은 그대로다.")
    @Test
    void whenOtherUser_thenIsolated() {
        // given
        프로필_저장_요청(USER_A, 프로필_저장_요청_생성(1996, 40_000_000, "EMPLOYEE"));

        // when
        ExtractableResponse<Response> beforeSave = 프로필_조회_요청(USER_B);
        프로필_저장_요청(USER_B, 프로필_저장_요청_생성(1980, 90_000_000, "SELF"));

        // then
        assertAll(
                () -> assertThat(beforeSave.jsonPath().<Object>get("data")).isNull(),
                () -> assertThat(프로필_조회_요청(USER_A).jsonPath().getInt("data.birthYear")).isEqualTo(1996),
                () -> assertThat(프로필_조회_요청(USER_B).jsonPath().getInt("data.birthYear")).isEqualTo(1980)
        );
    }

    @DisplayName("일부만 고치면 보내지 않은 칸은 그대로다.")
    @Test
    void whenPatch_thenOthersKept() {
        // given
        프로필_저장_요청(USER_A, 프로필_저장_요청_생성(1996, 40_000_000, "SME"));

        // when
        ExtractableResponse<Response> response = 프로필_부분_수정_요청(USER_A,
                InvestProfilePatchReq.builder().annualSalary(50_000_000L).build());

        // then
        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getLong("data.annualSalary")).isEqualTo(50_000_000),
                () -> assertThat(response.jsonPath().getInt("data.birthYear")).isEqualTo(1996),
                () -> assertThat(response.jsonPath().getString("data.workType")).isEqualTo("SME"),
                () -> assertThat(response.jsonPath().getBoolean("data.homeless")).isTrue(),
                () -> assertThat(프로필_조회_요청(USER_A).jsonPath().getMap("data"))
                        .isEqualTo(response.jsonPath().getMap("data"))
        );
    }

    @DisplayName("프로필이 없으면 네 칸을 다 보내야 만들어지고, 일부만 보내면 404 다.")
    @Test
    void whenPatchWithoutProfile_thenCreatedOnlyIfComplete() {
        assertAll(
                () -> assertThat(프로필_부분_수정_요청(USER_A,
                        InvestProfilePatchReq.builder().annualSalary(1L).build()).statusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND.value()),
                () -> assertThat(프로필_부분_수정_요청(USER_A, InvestProfilePatchReq.builder().birthYear(1996)
                        .annualSalary(1L).workType("NONE").homeless(false).build()).statusCode())
                        .isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(프로필_부분_수정_요청(USER_A,
                        InvestProfilePatchReq.builder().annualSalary(10_000_000_001L).build()).statusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(프로필_부분_수정_요청(USER_A,
                        InvestProfilePatchReq.builder().workType("FREELANCER").build()).statusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST.value())
        );
    }
}
