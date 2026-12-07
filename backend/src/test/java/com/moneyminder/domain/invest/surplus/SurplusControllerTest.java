package com.moneyminder.domain.invest.surplus;

import static com.moneyminder.domain.invest.surplus.SurplusTestHelper.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertAll;

import com.moneyminder.ControllerTest;
import com.moneyminder.domain.ledger.accountbook.application.port.out.AccountBookRepository;
import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.time.YearMonth;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

public class SurplusControllerTest extends ControllerTest {

    private static final Long USER_A = 1L;
    private static final Long USER_B = 2L;

    @Autowired
    private AccountBookRepository accountBookRepository;

    @DisplayName("토큰이 없으면 401 을 준다.")
    @Test
    void whenNoToken_thenUnauthorized() {
        assertThat(토큰_없이_여유자금_조회_요청().statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
    }

    @DisplayName("기간을 주지 않으면 지난 석 달을 오래된 달부터 돌려준다. 이번 달 거래는 세지 않고, 평균은 기록이 있는 달로만 나눈다.")
    @Test
    void whenNoMonths_thenLastThreeCompleteMonths() {
        // given
        YearMonth thisMonth = YearMonth.now();
        accountBookRepository.save(거래_생성(USER_A, TransactionType.INCOME, thisMonth.minusMonths(1), 3_000_000));
        accountBookRepository.save(거래_생성(USER_A, TransactionType.EXPENSE, thisMonth.minusMonths(1), 1_200_000));
        accountBookRepository.save(거래_생성(USER_A, TransactionType.INCOME, thisMonth.minusMonths(3), 3_000_000));
        accountBookRepository.save(거래_생성(USER_A, TransactionType.EXPENSE, thisMonth.minusMonths(3), 600_000));
        accountBookRepository.save(거래_생성(USER_A, TransactionType.EXPENSE, thisMonth, 9_000_000));
        accountBookRepository.save(거래_생성(USER_A, TransactionType.EXPENSE, thisMonth.minusMonths(4), 9_000_000));

        // when
        ExtractableResponse<Response> response = 여유자금_조회_요청(USER_A);

        // then
        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getList("data.months")).hasSize(3),
                () -> assertThat(response.jsonPath().getInt("data.months[0].year"))
                        .isEqualTo(thisMonth.minusMonths(3).getYear()),
                () -> assertThat(response.jsonPath().getInt("data.months[0].month"))
                        .isEqualTo(thisMonth.minusMonths(3).getMonthValue()),
                () -> assertThat(response.jsonPath().getLong("data.months[0].surplus")).isEqualTo(2_400_000),
                () -> assertThat(response.jsonPath().getLong("data.months[1].income")).isZero(),
                () -> assertThat(response.jsonPath().getInt("data.months[2].month"))
                        .isEqualTo(thisMonth.minusMonths(1).getMonthValue()),
                () -> assertThat(response.jsonPath().getLong("data.months[2].expense")).isEqualTo(1_200_000),
                () -> assertThat(response.jsonPath().getLong("data.income")).isEqualTo(3_000_000),
                () -> assertThat(response.jsonPath().getLong("data.expense")).isEqualTo(900_000),
                () -> assertThat(response.jsonPath().getLong("data.average")).isEqualTo(2_100_000),
                () -> assertThat(response.jsonPath().getBoolean("data.enough")).isTrue()
        );
    }

    @DisplayName("기간을 주면 그만큼만 본다.")
    @Test
    void whenMonthsGiven_thenThatManyMonths() {
        // given
        YearMonth thisMonth = YearMonth.now();
        accountBookRepository.save(거래_생성(USER_A, TransactionType.INCOME, thisMonth.minusMonths(1), 2_000_000));

        // when
        ExtractableResponse<Response> response = 여유자금_조회_요청(USER_A, 12);

        // then
        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getList("data.months")).hasSize(12),
                () -> assertThat(response.jsonPath().getInt("data.months[0].year"))
                        .isEqualTo(thisMonth.minusMonths(12).getYear()),
                () -> assertThat(response.jsonPath().getLong("data.months[11].income")).isEqualTo(2_000_000)
        );
    }

    @DisplayName("거래가 없으면 전부 0 이고 enough 가 false 다.")
    @Test
    void whenEmptyLedger_thenNotEnough() {
        ExtractableResponse<Response> response = 여유자금_조회_요청(USER_A);

        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getLong("data.average")).isZero(),
                () -> assertThat(response.jsonPath().getBoolean("data.enough")).isFalse(),
                () -> assertThat(response.jsonPath().getList("data.months")).hasSize(3)
        );
    }

    @DisplayName("1~12 를 벗어난 기간은 400 을 준다.")
    @Test
    void whenMonthsOutOfRange_thenBadRequest() {
        assertAll(
                () -> assertThat(여유자금_조회_요청(USER_A, 0).statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value()),
                () -> assertThat(여유자금_조회_요청(USER_A, 13).statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value())
        );
    }

    @DisplayName("남의 거래는 내 여유자금에 섞이지 않는다.")
    @Test
    void whenOtherUsersLedger_thenNotCounted() {
        // given
        accountBookRepository.save(
                거래_생성(USER_B, TransactionType.INCOME, YearMonth.now().minusMonths(1), 5_000_000));

        // when
        ExtractableResponse<Response> response = 여유자금_조회_요청(USER_A);

        // then
        assertAll(
                () -> assertThat(response.jsonPath().getLong("data.income")).isZero(),
                () -> assertThat(response.jsonPath().getBoolean("data.enough")).isFalse()
        );
    }
}
