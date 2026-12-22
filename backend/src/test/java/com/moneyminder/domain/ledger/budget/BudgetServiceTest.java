package com.moneyminder.domain.ledger.budget;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertAll;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.willReturn;

import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceCreateReq;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceSearchReq;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceUpdateReq;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.response.BudgetRes;
import com.moneyminder.domain.ledger.budget.application.port.out.BudgetRepository;
import com.moneyminder.domain.ledger.budget.application.port.out.CategoryReader;
import com.moneyminder.domain.ledger.budget.application.service.BudgetService;
import com.moneyminder.domain.ledger.budget.domain.Budget;
import com.moneyminder.domain.ledger.category.application.port.out.CategoryRepository;
import com.moneyminder.domain.ledger.category.domain.Category;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
public class BudgetServiceTest {

    @Autowired
    private BudgetService budgetService;

    @Autowired
    private BudgetRepository budgetRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private CategoryRepository categoryRepository;

    @SpyBean
    private CategoryReader categoryReader;

    private final Budget setupBudget = Budget.builder()
            .year(2021)
            .month(1)
            .userId(1L)
            .categoryCode("카테고리코드")
            .amount(BigInteger.valueOf(100000))
            .build();

    @BeforeEach
    public void setUp() {
        jdbcTemplate.execute("TRUNCATE TABLE budget");
        jdbcTemplate.execute("ALTER TABLE budget ALTER COLUMN id RESTART WITH 1");
        budgetRepository.save(setupBudget);

        // 카테고리도 초기화 (필요 시)
        jdbcTemplate.execute("TRUNCATE TABLE category");
        jdbcTemplate.execute("ALTER TABLE category ALTER COLUMN id RESTART WITH 1");

        // 카테고리를 isDeleted = false로 저장
        Category category = Category.builder()
                .categoryCode("카테고리코드")
                .categoryName("테스트카테고리")
                .categoryType(CategoryType.EXPENSE)
                .isCustom(true)
                .userId(1L)
                .description("설명")
                .build();

        categoryRepository.save(category);

        willReturn(true).given(categoryReader).isUsableBy(eq("카테고리코드"), any());
    }

    @Nested
    class 성공테스트 {

        @DisplayName("생성 - 성공적으로 예산을 생성한다.")
        @Test
        void whenCreateBudget_thenSuccess() {
            // given
            BudgetServiceCreateReq request = BudgetServiceCreateReq.builder()
                    .year(2021)
                    .month(2)
                    .userId(1L)
                    .categoryCode("카테고리코드")
                    .amount(BigInteger.valueOf(100000))
                    .build();

            // when
            BudgetRes response = budgetService.create(request);
            Budget findBudget = budgetRepository.findById(response.budgetId()).get();

            // then
            assertThat(findBudget.getYear()).isEqualTo(request.year());
        }

        @DisplayName("수정 - 성공적으로 예산을 수정한다.")
        @Test
        void whenUpdateBudget_thenSuccess() {
            // given
            BudgetServiceUpdateReq request = BudgetServiceUpdateReq.builder()
                    .budgetId(1L)
                    .userId(1L)
                    .amount(BigInteger.valueOf(20000))
                    .build();

            // when
            budgetService.update(request);
            Budget findBudget = budgetRepository.findById(1L).get();

            // then
            assertThat(findBudget.getAmount()).isEqualTo(20000);
        }

        @DisplayName("삭제 - 성공적으로 예산을 삭제한다.")
        @Test
        void whenDeleteBudget_thenSuccess() {
            // given
            Long budgetId = 1L;
            Long userId = 1L;

            // when
            budgetService.delete(budgetId, userId);

            // then
            assertThat(budgetRepository.findById(budgetId)).isEmpty();
        }

        @DisplayName("조회 - 성공적으로 예산을 조회한다.")
        @Test
        void whenGetBudget_thenSuccess() {
            // given
            Long budgetId = 1L;

            // when
            BudgetRes response = budgetService.getById(budgetId, 1L);

            // then
            assertThat(response.budgetId()).isEqualTo(budgetId);
        }

        @DisplayName("조회 - 성공적으로 사용자의 연도별 예산을 조회한다.")
        @Test
        void whenGetBudgetByUserIdAndYear_thenSuccess() {
            // given
            Long userId = 1L;
            Integer year = 2021;

            Budget budget = BudgetServiceCreateReq.builder()
                    .year(2022)
                    .month(2)
                    .userId(1L)
                    .amount(BigInteger.valueOf(100000))
                    .categoryCode("카테고리코드")
                    .build()
                    .toDomain();

            budgetRepository.save(budget);

            // when
            List<BudgetRes> yearBudgetList = budgetService.getByUserIdAndSearch(userId,
                    BudgetServiceSearchReq.builder()
                            .year(year)
                            .build()
            );

            // then
            assertThat(yearBudgetList.size()).isEqualTo(1);
            assertThat(yearBudgetList.get(0).year()).isEqualTo(year);
        }

        @DisplayName("조회 - 성공적으로 사용자의 연도와 월별 예산을 조회한다. (카테고리와 inner join)")
        @Test
        void whenGetBudgetByUserIdAndYearAndMonth_thenSuccess() {
            // given
            Long userId = setupBudget.getUserId();
            Integer year = setupBudget.getYear();
            Integer month = setupBudget.getMonth();

            // when
            List<BudgetRes> response = budgetService.getByUserIdAndSearch(userId,
                    BudgetServiceSearchReq.builder()
                            .year(year)
                            .month(month)
                            .build()
            );

            // then
            assertThat(response.get(0).year()).isEqualTo(year);
            assertThat(response.get(0).month()).isEqualTo(month);
        }

        @DisplayName("조회 - 연도별 예산 조회시 해당 연도의 예산이 없을 경우 빈 리스트를 반환한다.")
        @Test
        void whenGetBudgetByUserIdAndYear_thenEmptyList() {
            // given
            Long userId = 99L;

            // when
            List<BudgetRes> response = budgetService.getByUserIdAndSearch(userId, BudgetServiceSearchReq.builder().build());

            // then
            assertThat(response).isEmpty();
        }

        @DisplayName("조회 - 연도와 월별 예산 조회시 해당 연도와 월의 예산이 없을 경우 빈 리스트를 반환한다.")
        @Test
        void whenGetBudgetByUserIdAndYearAndMonth_thenEmptyList() {
            // given
            Long userId = 99L;

            // when
            List<BudgetRes> response = budgetService.getByUserIdAndSearch(userId, BudgetServiceSearchReq.builder().build());

            // then
            assertThat(response).isEmpty();
        }

        @DisplayName("생성 - 같은 달 같은 카테고리의 예산이 이미 있으면 새로 만들지 않고 금액을 바꾼다.")
        @Test
        void whenCreateExistingBudget_thenAmountChanged() {
            // given
            BudgetServiceCreateReq request = BudgetServiceCreateReq.builder()
                    .year(setupBudget.getYear())
                    .month(setupBudget.getMonth())
                    .userId(setupBudget.getUserId())
                    .amount(BigInteger.valueOf(123_456))
                    .categoryCode(setupBudget.getCategoryCode())
                    .build();

            // when
            BudgetRes response = budgetService.create(request);

            // then
            assertAll(
                    () -> assertThat(response.budgetId()).isEqualTo(1L),
                    () -> assertThat(budgetService.getById(1L, setupBudget.getUserId()).amount())
                            .isEqualTo(BigInteger.valueOf(123_456))
            );
        }
    }

    @Nested
    class 예외테스트 {

        @DisplayName("생성 - 존재하지 않는 카테고리 코드로 예산을 생성할 경우 예외를 발생시킨다.")
        @Test
        void whenCreateBudgetNotFoundCategory_thenThrowException() {
            // given
            BudgetServiceCreateReq request = BudgetServiceCreateReq.builder()
                    .year(2021)
                    .month(2)
                    .userId(1L)
                    .amount(BigInteger.valueOf(100000))
                    .categoryCode("존재하지않는카테고리코드")
                    .build();

            // when, then
            assertThatThrownBy(() -> budgetService.create(request))
                    .isInstanceOf(BaseException.class)
                    .hasFieldOrPropertyWithValue("resultCode", ResultCode.CATEGORY_NOT_FOUND);
        }

        @DisplayName("수정 - 사용자가 다를 경우 예외를 발생시킨다.")
        @Test
        void whenUpdateBudget_thenThrowException() {
            // given
            BudgetServiceUpdateReq request = BudgetServiceUpdateReq.builder()
                    .budgetId(1L)
                    .userId(2L)
                    .amount(BigInteger.valueOf(20000))
                    .build();

            // when, then
            assertThatThrownBy(() -> budgetService.update(request))
                    .isInstanceOf(BaseException.class)
                    .hasFieldOrPropertyWithValue("resultCode", ResultCode.BUDGET_FORBIDDEN);
        }

        @DisplayName("삭제 - 사용자가 다를 경우 예외를 발생시킨다.")
        @Test
        void whenDeleteBudget_thenThrowException() {
            // given
            Long budgetId = 1L;
            Long userId = 2L;

            // when, then
            assertThatThrownBy(() -> budgetService.delete(budgetId, userId))
                    .isInstanceOf(BaseException.class)
                    .hasFieldOrPropertyWithValue("resultCode", ResultCode.BUDGET_FORBIDDEN);
        }

        @DisplayName("조회 - 남의 예산은 식별자를 알아도 조회하지 못한다.")
        @Test
        void whenGetBudgetOfOthers_thenThrowException() {
            assertThatThrownBy(() -> budgetService.getById(1L, 9999L))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.BUDGET_FORBIDDEN.getMessage());
        }

        @DisplayName("조회 - 존재하지 않는 예산을 조회할 경우 예외를 발생시킨다.")
        @Test
        void whenGetBudget_thenThrowException() {
            // given
            Long budgetId = 2L;

            // when, then
            assertThatThrownBy(() -> budgetService.getById(budgetId, 1L))
                    .isInstanceOf(BaseException.class)
                    .hasFieldOrPropertyWithValue("resultCode", ResultCode.BUDGET_NOT_FOUND);
        }
    }

}
