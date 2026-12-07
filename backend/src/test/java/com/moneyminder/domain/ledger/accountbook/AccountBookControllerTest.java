package com.moneyminder.domain.ledger.accountbook;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertAll;

import com.moneyminder.ControllerTest;
import com.moneyminder.domain.ledger.accountbook.adapter.in.web.dto.AccountBookCreateReq;
import com.moneyminder.domain.ledger.accountbook.application.port.out.AccountBookRepository;
import com.moneyminder.domain.ledger.category.CategoryTestHelper;
import com.moneyminder.domain.ledger.category.application.port.out.CategoryRepository;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.math.BigInteger;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.http.HttpStatus;

class AccountBookControllerTest extends ControllerTest {

    @Autowired
    private AccountBookRepository accountBookRepository;

    @SpyBean
    private CategoryRepository categoryRepository;

    @BeforeEach
    void setupMocks() {
        org.mockito.Mockito.doAnswer(call -> {
            @SuppressWarnings("unchecked")
            java.util.List<com.moneyminder.domain.ledger.category.domain.Category> real = (java.util.List<com.moneyminder.domain.ledger.category.domain.Category>) call.callRealMethod();
            java.util.Set<String> found = real.stream().map(com.moneyminder.domain.ledger.category.domain.Category::getCategoryCode).collect(java.util.stream.Collectors.toSet());
            return java.util.stream.Stream.concat(real.stream(), call.<java.util.Collection<String>>getArgument(0).stream().filter(code -> !found.contains(code)).map(code -> com.moneyminder.domain.ledger.category.domain.Category.builder().categoryName("테스트").categoryCode(code).categoryType(com.moneyminder.domain.ledger.category.domain.type.CategoryType.EXPENSE).isCustom(false).userId(0L).description("설명").build())).toList();
        }).when(categoryRepository).findByCategoryCodes(org.mockito.ArgumentMatchers.any());
    }


    @DisplayName("가계부 등록 - 금액이 0 이하이면 400")
    @Test
    void givenNonPositiveAmount_whenCreateAccountBook_thenBadRequest() {
        AccountBookCreateReq valid = AccountTestHelper.가계부_등록_요청_생성();
        AccountBookCreateReq negative = AccountBookCreateReq.builder()
                .amount(java.math.BigInteger.valueOf(-1))
                .categoryCode(valid.categoryCode())
                .transactionDate(valid.transactionDate())
                .memo(valid.memo())
                .build();

        ExtractableResponse<Response> response = AccountTestHelper.가계부_등록_요청(negative);

        assertThat(response.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
    }

    @DisplayName("가계부 등록")
    @Test
    void givenAccountBookCreateRequest_whenCreateAccountBook_thenSuccess() {
        // given
        AccountBookCreateReq request = AccountTestHelper.가계부_등록_요청_생성();

        // when
        ExtractableResponse<Response> response = AccountTestHelper.가계부_등록_요청(request);

        // then
        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getString("data.amount")).isEqualTo("1000"),
                () -> assertThat(accountBookRepository.findById(1L)).isPresent()
        );
    }

    @DisplayName("가계부 수정")
    @Test
    void givenAccountBookUpdateRequest_whenUpdateAccountBook_thenSuccess() {
        // given
        AccountBookCreateReq request = AccountTestHelper.가계부_등록_요청_생성();
        AccountTestHelper.가계부_등록_요청(request);

        // when
        ExtractableResponse<Response> updateResponse = AccountTestHelper.가계부_수정_요청(AccountTestHelper.가계부_수정_요청_생성());

        // then
        assertAll(
                () -> assertThat(updateResponse.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(updateResponse.jsonPath().getString("data.amount")).isEqualTo("1500"),
                () -> assertThat(accountBookRepository.findById(1L).get().getAmount()).isEqualTo(new BigInteger("1500"))
        );
    }

    @DisplayName("가계부 삭제")
    @Test
    void givenAccountBookDeleteRequest_whenDeleteAccountBook_thenSuccess() {
        // given
        AccountTestHelper.가계부_등록_요청(AccountTestHelper.가계부_등록_요청_생성());

        // when
        ExtractableResponse<Response> deleteResponse = AccountTestHelper.가계부_삭제_요청(1L);

        // then
        assertAll(
                () -> assertThat(deleteResponse.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(accountBookRepository.findById(1L)).isEmpty()
        );
    }

    @DisplayName("가계부 조회 - accountId 조회")
    @Test
    void givenAccountId_whenGetAccountBook_thenSuccess() {
        // given
        AccountTestHelper.가계부_등록_요청(AccountTestHelper.가계부_등록_요청_생성());

        // when
        ExtractableResponse<Response> response = AccountTestHelper.가계부_조회_요청(1L);

        // then
        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getString("data.amount")).isEqualTo("1000")
        );
    }

    @DisplayName("가계부 조회 - 사용자 조회")
    @Test
    void givenUserId_whenGetAccountBook_thenSuccess() {
        // given
        AccountTestHelper.가계부_등록_요청(AccountTestHelper.가계부_등록_요청_생성());
        AccountTestHelper.가계부_등록_요청(AccountTestHelper.가계부_등록_요청_생성());

        // when
        ExtractableResponse<Response> response = AccountTestHelper.가계부_조회_요청_사용자();

        // then
        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getList("data")).hasSize(2),
                () -> assertThat(response.jsonPath().getString("data[0].amount")).isEqualTo("1000")
        );
    }

    @DisplayName("가계부 조회 - 목록 응답에 카테고리 이름과 유형이 담긴다")
    @Test
    void givenCategory_whenGetAccountBooks_thenCategoryNameIncluded() {
        // given
        String categoryCode = CategoryTestHelper.카테고리_등록_요청(CategoryTestHelper.카테고리_등록_요청_생성())
                .jsonPath().getString("data.categoryCode");

        AccountTestHelper.가계부_등록_요청(AccountBookCreateReq.builder()
                .amount(new BigInteger("1000"))
                .categoryCode(categoryCode)
                .transactionDate(LocalDate.now())
                .memo("Sample memo")
                .build());

        // when
        ExtractableResponse<Response> response = AccountTestHelper.가계부_조회_요청_사용자();

        // then
        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getString("data[0].categoryCode")).isEqualTo(categoryCode),
                () -> assertThat(response.jsonPath().getString("data[0].categoryName")).isEqualTo("카테고리 이름"),
                () -> assertThat(response.jsonPath().getString("data[0].categoryType")).isEqualTo("EXPENSE")
        );
    }

}
