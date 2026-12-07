package com.moneyminder.domain.ledger.budget;

import static com.moneyminder.domain.ledger.budget.BudgetTestHelper.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertAll;

import com.moneyminder.ControllerTest;
import com.moneyminder.domain.ledger.budget.adapter.in.web.dto.BudgetCreateReq;
import com.moneyminder.domain.ledger.budget.application.port.out.BudgetRepository;
import com.moneyminder.domain.ledger.category.application.port.out.CategoryRepository;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.math.BigInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.http.HttpStatus;

public class BudgetControllerTest extends ControllerTest {

    @Autowired
    private BudgetRepository budgetRepository;

    @SpyBean
    private CategoryRepository categoryRepository;

    @BeforeEach
    void setupMocks() {
        org.mockito.Mockito.doAnswer(call -> call.<java.util.Collection<String>>getArgument(0).stream().map(code -> com.moneyminder.domain.ledger.category.domain.Category.builder().categoryName("테스트").categoryCode(code).categoryType(com.moneyminder.domain.ledger.category.domain.type.CategoryType.EXPENSE).isCustom(false).userId(0L).description("설명").build()).toList()).when(categoryRepository).findByCategoryCodes(org.mockito.ArgumentMatchers.any());
    }

    @DisplayName("예산 등록")
    @Test
    void givenBudgetCreateRequest_whenCreateBudget_thenSuccess() {
        // given
        BudgetCreateReq request = 예산_등록_요청_생성("2021", "1", BigInteger.TEN);

        // when
        ExtractableResponse<Response> response = 예산_등록_요청(request);

        // then
        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getString("data.year")).isEqualTo("2021"),
                () -> assertThat(response.jsonPath().getString("data.month")).isEqualTo("1"),
                () -> assertThat(response.jsonPath().getString("data.amount")).isEqualTo(BigInteger.TEN.toString())
        );
    }

    @DisplayName("예산 수정")
    @Test
    void givenBudgetUpdateRequest_whenUpdateBudget_thenSuccess() {
        // given
        예산_등록_요청(예산_등록_요청_생성("2021", "1", BigInteger.TEN));

        // when
        ExtractableResponse<Response> updateResponse = 예산_수정_요청(예산_수정_요청_생성(1L, BigInteger.TWO));

        // then
        assertAll(
                () -> assertThat(updateResponse.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(updateResponse.jsonPath().getString("data.amount")).isEqualTo(BigInteger.TWO.toString()),
                () -> assertThat(budgetRepository.getById(1L).getAmount()).isEqualTo(BigInteger.TWO)
        );
    }

    @DisplayName("예산 삭제")
    @Test
    void givenBudgetId_whenDeleteBudget_thenSuccess() {
        // given
        예산_등록_요청(예산_등록_요청_생성("2021", "1", BigInteger.TEN));

        // when
        ExtractableResponse<Response> deleteResponse = 예산_삭제_요청(1L);

        // then
        assertAll(
                () -> assertThat(deleteResponse.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(budgetRepository.findById(1L).isPresent()).isFalse()
        );
    }

    @DisplayName("예산 조회 - budgetId 조회")
    @Test
    void givenBudgetId_whenFindBudgetById_thenSuccess() {
        // given
        예산_등록_요청(예산_등록_요청_생성("2021", "1", BigInteger.TEN));

        // when
        ExtractableResponse<Response> response = 예산_조회_요청(1L);

        // then
        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getString("data.year")).isEqualTo("2021"),
                () -> assertThat(response.jsonPath().getString("data.month")).isEqualTo("1"),
                () -> assertThat(response.jsonPath().getString("data.amount")).isEqualTo(BigInteger.TEN.toString())
        );
    }

}
