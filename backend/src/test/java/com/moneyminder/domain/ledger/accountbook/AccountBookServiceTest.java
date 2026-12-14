package com.moneyminder.domain.ledger.accountbook;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;
import static org.assertj.core.api.AssertionsForClassTypes.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.willReturn;

import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceCreateReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceSearchReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceUpdateReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookCategorySummaryRes;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookMonthSummaryRes;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookRes;
import com.moneyminder.domain.ledger.accountbook.application.port.out.AccountBookRepository;
import com.moneyminder.domain.ledger.accountbook.application.port.out.CategoryReader;
import com.moneyminder.domain.ledger.accountbook.application.service.AccountBookService;
import com.moneyminder.domain.ledger.accountbook.domain.AccountBook;
import com.moneyminder.domain.ledger.accountbook.domain.AccountBookCategory;
import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
public class AccountBookServiceTest {

    @Autowired
    private AccountBookService accountBookService;

    @Autowired
    private AccountBookRepository accountBookRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @SpyBean
    private CategoryReader categoryReader;

    @BeforeEach
    void setUp() {
        jdbcTemplate.update("TRUNCATE TABLE account_book");
        jdbcTemplate.update("ALTER TABLE account_book ALTER COLUMN id RESTART WITH 1");

        accountBookRepository.save(AccountBook.builder()
                .userId(1L)
                .categoryCode("카테고리코드")
                .transactionType(TransactionType.EXPENSE)
                .memo("메모")
                .transactionDate(LocalDate.now())
                .amount(BigInteger.valueOf(10000))
                .build());

        willReturn(true).given(categoryReader).isUsableBy(eq("카테고리코드"), any());
    }

    @Nested
    class 성공테스트 {

        @DisplayName("생성 - 성공적으로 가계부를 생성한다.")
        @Test
        void whenCreateAccountBook_thenSuccess() {
            // given
            AccountBookServiceCreateReq request = AccountBookServiceCreateReq.builder()
                    .userId(1L)
                    .memo("메모")
                    .categoryCode("카테고리코드")
                    .transactionDate(LocalDate.now())
                    .amount(BigInteger.valueOf(99999))
                    .build();

            // when
            accountBookService.create(request);
            AccountBook accountBook = accountBookRepository.getById(2L);

            // then
            assertThat(accountBook.getUserId()).isEqualTo(1L);
            assertThat(accountBook.getCategoryCode()).isEqualTo("카테고리코드");
            assertThat(accountBook.getMemo()).isEqualTo("메모");
            assertThat(accountBook.getAmount()).isEqualTo(BigInteger.valueOf(99999));
        }


        @DisplayName("수정 - 기존 가계부를 성공적으로 수정한다.")
        @Test
        void whenUpdateAccountBook_thenSuccess() {
            // given
            AccountBookServiceUpdateReq request = AccountBookServiceUpdateReq.builder()
                    .accountId(1L)
                    .userId(1L)
                    .categoryCode("수정 카테고리")
                    .memo("수정된 메모")
                    .transactionDate(LocalDate.now())
                    .amount(BigInteger.valueOf(100000))
                    .build();

            willReturn(true).given(categoryReader).isUsableBy(eq(request.categoryCode()), any());

            // when
            accountBookService.update(request);
            AccountBook accountBook = accountBookRepository.getById(1L);

            // then
            assertThat(accountBook.getUserId()).isEqualTo(1L);
            assertThat(accountBook.getCategoryCode()).isEqualTo("수정 카테고리");
            assertThat(accountBook.getMemo()).isEqualTo("수정된 메모");
            assertThat(accountBook.getAmount()).isEqualTo(BigInteger.valueOf(100000));
        }

        @DisplayName("삭제 - 특정 가계부를 성공적으로 삭제한다.")
        @Test
        void whenDeleteAccountBook_thenSuccess() {
            // given
            AccountBook accountBook = accountBookRepository.getById(1L);

            // when
            accountBookService.delete(accountBook.getAccountId(), 1L);

            // then
            assertThat(accountBookRepository.findById(1L)).isEmpty();
        }

        @DisplayName("조회 - ID로 가계부를 성공적으로 조회한다.")
        @Test
        void whenGetAccountBookById_thenSuccess() {
            // when
            AccountBookRes accountBook = accountBookService.getById(1L, 1L);

            // then
            assertThat(accountBook.accountId()).isEqualTo(1L);
            assertThat(accountBook.memo()).isEqualTo("메모");
        }

        @DisplayName("조회 - 사용자 식별자로 가계부를 성공적으로 조회한다.")
        @Test
        void whenGetAccountBookByUserId_thenSuccess() {
            //given
            accountBookRepository.save(AccountBook.builder()
                    .userId(9L)
                    .categoryCode("카테고리코드2")
                    .transactionType(TransactionType.EXPENSE)
                    .memo("메모2")
                    .transactionDate(LocalDate.now())
                    .amount(BigInteger.valueOf(10000))
                    .build());

            // when
            List<AccountBookRes> accountBookResList = accountBookService.getByUserId(1L);

            // then
            assertThat(accountBookResList).hasSize(1);
        }

        @DisplayName("조회 - 가계부 조회시 카테고리가 없는 경우 기본 카테고리로 대체한다.")
        @Test
        void whenGetAccountBookByCategoryIsNull_thenSuccess() {
            //given
            accountBookRepository.save(AccountBook.builder()
                    .userId(1L)
                    .categoryCode("")
                    .transactionType(TransactionType.EXPENSE)
                    .memo("메모")
                    .transactionDate(LocalDate.now())
                    .amount(BigInteger.valueOf(10000))
                    .build());

            // when
            List<AccountBookRes> accountBookResList = accountBookService.getByUserId(1L);

            // then
            assertThat(accountBookResList).hasSize(2);
            assertThat(accountBookResList.get(1).categoryCode()).isEqualTo(AccountBookCategory.UNCLASSIFIED_CODE);
        }

        @DisplayName("조회 - 사용자 식별자로 가계부 조회시 결과가 없으면 빈 리스트를 반환한다.")
        @Test
        void whenGetAccountBookByUserId_thenEmptyList() {
            // when
            List<AccountBookRes> accountBookResList = accountBookService.getByUserId(2L);

            // then
            assertThat(accountBookResList).isEmpty();
        }

        @DisplayName("조회 - 검색조건에 카테고리 코드가 없는 경우 전체 카테고리로 조회한다.")
        @Test
        void whenGetAccountBookBySearchCategoryIsNull_thenSuccess() {
            //given
            accountBookRepository.save(AccountBook.builder()
                    .userId(1L)
                    .categoryCode("카테고리코드2")
                    .transactionType(TransactionType.EXPENSE)
                    .memo("메모2")
                    .transactionDate(LocalDate.now())
                    .amount(BigInteger.valueOf(10000))
                    .build());

            // when
            List<AccountBookRes> accountBookResList = accountBookService.getByUserIdAndSearch(
                    1L,
                    AccountBookServiceSearchReq.builder().build()
            );

            // then
            assertThat(accountBookResList).hasSize(2);
        }

        @DisplayName("조회 - 검색조건에 카테고리 코드가 있는 경우 해당 카테고리로 조회한다.")
        @Test
        void whenGetAccountBookBySearchCategoryIsNotNull_thenSuccess() {
            //given
            accountBookRepository.save(AccountBook.builder()
                    .userId(1L)
                    .categoryCode("카테고리코드2")
                    .transactionType(TransactionType.EXPENSE)
                    .memo("메모2")
                    .transactionDate(LocalDate.now())
                    .amount(BigInteger.valueOf(10000))
                    .build());

            // when
            List<AccountBookRes> accountBookResList = accountBookService.getByUserIdAndSearch(
                    1L, AccountBookServiceSearchReq.builder().categoryCode("카테고리코드2").build());

            // then
            assertThat(accountBookResList).hasSize(1);
        }

        @DisplayName("조회 - 검색조건에 메모가 있는 경우 해당 메모로 조회한다.")
        @Test
        void whenGetAccountBookBySearchMemoIsNotNull_thenSuccess() {
            //given
            accountBookRepository.save(AccountBook.builder()
                    .userId(1L)
                    .categoryCode("카테고리코드2")
                    .transactionType(TransactionType.EXPENSE)
                    .memo("메모2")
                    .transactionDate(LocalDate.now())
                    .amount(BigInteger.valueOf(10000))
                    .build());

            // when
            List<AccountBookRes> accountBookResList = accountBookService.getByUserIdAndSearch(
                    1L, AccountBookServiceSearchReq.builder().memo("메모2").build());

            // then
            assertThat(accountBookResList).hasSize(1);
        }

        @DisplayName("조회 - 검색조건에 시작일과 종료일이 있는 경우 해당 기간으로 조회한다.")
        @Test
        void whenGetAccountBookBySearchDateIsNotNull_thenSuccess() {
            //given
            accountBookRepository.save(AccountBook.builder()
                    .userId(1L)
                    .categoryCode("카테고리코드2")
                    .transactionType(TransactionType.EXPENSE)
                    .memo("메모2")
                    .transactionDate(LocalDate.now())
                    .amount(BigInteger.valueOf(10000))
                    .build());

            // when
            List<AccountBookRes> accountBookResList = accountBookService.getByUserIdAndSearch(
                    1L,
                    AccountBookServiceSearchReq.builder().startDate(LocalDate.now().minusDays(1))
                            .endDate(LocalDate.now().plusDays(1)).build());

            // then
            assertThat(accountBookResList).hasSize(2);
        }

        @DisplayName("조회 - 검색조건에 시작일과 종료일이 없는 경우 전체 기간으로 조회한다.")
        @Test
        void whenGetAccountBookBySearchDateIsNull_thenSuccess() {
            //given
            accountBookRepository.save(AccountBook.builder()
                    .userId(1L)
                    .categoryCode("카테고리코드2")
                    .transactionType(TransactionType.EXPENSE)
                    .memo("메모2")
                    .transactionDate(LocalDate.now())
                    .amount(BigInteger.valueOf(10000))
                    .build());

            // when
            List<AccountBookRes> accountBookResList = accountBookService.getByUserIdAndSearch(
                    1L,
                    AccountBookServiceSearchReq.builder().startDate(null).endDate(null).build());

            // then
            assertThat(accountBookResList).hasSize(2);
        }

        @DisplayName("조회 - 검색조건에 시작일이 종료일보다 큰 경우 빈 리스트를 반환한다.")
        @Test
        void whenGetAccountBookBySearchDateIsInvalid_thenEmptyList() {
            //given
            accountBookRepository.save(AccountBook.builder()
                    .userId(1L)
                    .categoryCode("카테고리코드2")
                    .transactionType(TransactionType.EXPENSE)
                    .memo("메모2")
                    .transactionDate(LocalDate.now())
                    .amount(BigInteger.valueOf(10000))
                    .build());

            // when
            List<AccountBookRes> accountBookResList = accountBookService.getByUserIdAndSearch(
                    1L,
                    AccountBookServiceSearchReq.builder().startDate(LocalDate.now().plusDays(1))
                            .endDate(LocalDate.now()).build());

            // then
            assertThat(accountBookResList).isEmpty();
        }

        @DisplayName("조회 - 검색조건에 시작일이 없는 경우 종료일까지 조회한다.")
        @Test
        void whenGetAccountBookBySearchStartDateIsNull_thenSuccess() {
            //given
            accountBookRepository.save(AccountBook.builder()
                    .userId(1L)
                    .categoryCode("카테고리코드2")
                    .transactionType(TransactionType.EXPENSE)
                    .memo("메모2")
                    .transactionDate(LocalDate.now())
                    .amount(BigInteger.valueOf(10000))
                    .build());

            // when
            List<AccountBookRes> accountBookResList = accountBookService.getByUserIdAndSearch(
                    1L, AccountBookServiceSearchReq.builder().endDate(LocalDate.now()).build());

            // then
            assertThat(accountBookResList).hasSize(2);
        }

        @DisplayName("조회 - 검색조건에 종료일이 없는 경우 시작일부터 조회한다.")
        @Test
        void whenGetAccountBookBySearchEndDateIsNull_thenSuccess() {
            //given
            accountBookRepository.save(AccountBook.builder()
                    .userId(1L)
                    .categoryCode("카테고리코드2")
                    .transactionType(TransactionType.EXPENSE)
                    .memo("메모2")
                    .transactionDate(LocalDate.now())
                    .amount(BigInteger.valueOf(10000))
                    .build());

            // when
            List<AccountBookRes> accountBookResList = accountBookService.getByUserIdAndSearch(
                    1L,
                    AccountBookServiceSearchReq.builder().startDate(LocalDate.now()).build());

            // then
            assertThat(accountBookResList).hasSize(2);
        }

    }

    @Nested
    class 예외테스트 {

        @DisplayName("생성 - 가계부 생성시 카테고리가 존재하지 않는 경우 예외를 발생시킨다.")
        @Test
        void whenCreateAccountBook_thenThrowException() {
            // given
            AccountBookServiceCreateReq request = AccountBookServiceCreateReq.builder()
                    .userId(1L)
                    .memo("메모")
                    .categoryCode("존재하지 않는 카테고리")
                    .transactionDate(LocalDate.now())
                    .amount(BigInteger.valueOf(99999))
                    .build();

            // when & then
            assertThatThrownBy(() -> accountBookService.create(request))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.CATEGORY_NOT_FOUND.getMessage());
        }

        @DisplayName("수정 - 가계부 수정시 사용자가 다른 경우 예외를 발생시킨다.")
        @Test
        void whenUpdateAccountBook_thenThrowException() {
            // given
            AccountBookServiceUpdateReq request = AccountBookServiceUpdateReq.builder()
                    .accountId(1L)
                    .userId(2L)
                    .categoryCode("수정 카테고리")
                    .memo("수정된 메모")
                    .transactionDate(LocalDate.now())
                    .amount(BigInteger.valueOf(100000))
                    .build();

            willReturn(true).given(categoryReader).isUsableBy(eq(request.categoryCode()), any());

            // when & then
            assertThatThrownBy(() -> accountBookService.update(request))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.ACCOUNT_BOOK_FORBIDDEN.getMessage());
        }

        @DisplayName("삭제 - 가계부 삭제시 사용자가 다른 경우 예외를 발생시킨다.")
        @Test
        void whenDeleteAccountBook_thenThrowException() {
            // given
            AccountBook accountBook = accountBookRepository.getById(1L);

            // when & then
            assertThatThrownBy(() -> accountBookService.delete(accountBook.getAccountId(), 2L))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.ACCOUNT_BOOK_FORBIDDEN.getMessage());
        }

        @DisplayName("조회 - 남의 가계부는 식별자를 알아도 조회하지 못한다.")
        @Test
        void whenGetAccountBookByIdOfOthers_thenThrowException() {
            assertThatThrownBy(() -> accountBookService.getById(1L, 9999L))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.ACCOUNT_BOOK_FORBIDDEN.getMessage());
        }

        @DisplayName("조회 - ID로 가계부 조회시 가계부가 존재하지 않는 경우 예외를 발생시킨다.")
        @Test
        void whenGetAccountBookById_thenThrowException() {
            // when & then
            assertThatThrownBy(() -> accountBookService.getById(999L, 1L))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.ACCOUNT_BOOK_NOT_FOUND.getMessage());
        }


    }



    @Nested
    class 월간_요약 {

        private static final Long SUMMARY_USER_ID = 77L;

        @DisplayName("달의 모든 날이 한 주에만 더해져, 주 합계의 합이 월 합계와 같다.")
        @ParameterizedTest
        @CsvSource({"2026-11, 6", "2027-02, 4", "2026-02, 5", "2026-08, 6"})
        void whenEveryDayHasExpense_thenWeeksSumToMonthTotal(YearMonth yearMonth, int weekCount) {
            BigInteger expected = BigInteger.ZERO;
            for (int day = 1; day <= yearMonth.lengthOfMonth(); day++) {
                BigInteger amount = BigInteger.valueOf(1000L * day);
                expected = expected.add(amount);

                accountBookRepository.save(AccountBook.builder()
                        .userId(SUMMARY_USER_ID)
                        .categoryCode("카테고리코드")
                        .transactionType(TransactionType.EXPENSE)
                        .memo("메모")
                        .transactionDate(yearMonth.atDay(day))
                        .amount(amount)
                        .build());
            }

            AccountBookMonthSummaryRes summary = accountBookService.getMonthSummary(SUMMARY_USER_ID,
                    yearMonth.getYear(), yearMonth.getMonthValue());

            BigInteger weeklyTotal = summary.weeklySummary().values().stream()
                    .map(AccountBookMonthSummaryRes.WeekSummary::weekTotalExpense)
                    .reduce(BigInteger.ZERO, BigInteger::add);

            assertThat(summary.weeklySummary()).hasSize(weekCount);
            assertThat(summary.monthTotalExpense()).isEqualTo(expected);
            assertThat(weeklyTotal).isEqualTo(expected);
            assertThat(summary.monthTotalIncome()).isEqualTo(BigInteger.ZERO);
        }
    }

    @Nested
    class 카테고리별_합계 {

        private static final Long CATEGORY_USER_ID = 88L;
        private static final LocalDate DAY = LocalDate.of(2026, 11, 10);

        @DisplayName("같은 카테고리는 합치고, 찾지 못한 카테고리는 기본 카테고리로 모은다.")
        @Test
        void whenSameCategoryRepeats_thenSumsPerCategory() {
            기록("식비코드", 3000);
            기록("없는코드", 500);
            기록("식비코드", 7000);
            willReturn(Map.of("식비코드", new AccountBookCategory("식비코드", "식비", TransactionType.EXPENSE, true)))
                    .given(categoryReader).findByCodes(any());

            List<AccountBookCategorySummaryRes> summaries = accountBookService.getTotalAmountByCategory(
                    CATEGORY_USER_ID, DAY, DAY);

            assertThat(summaries).extracting(AccountBookCategorySummaryRes::categoryCode,
                            AccountBookCategorySummaryRes::categoryName,
                            AccountBookCategorySummaryRes::totalSpentAmount)
                    .containsExactlyInAnyOrder(
                            tuple("식비코드", "식비", BigInteger.valueOf(10000)),
                            tuple(AccountBookCategory.UNCLASSIFIED_CODE, AccountBookCategory.UNCLASSIFIED_NAME,
                                    BigInteger.valueOf(500)));
        }

        private void 기록(String categoryCode, long amount) {
            accountBookRepository.save(AccountBook.builder()
                    .userId(CATEGORY_USER_ID)
                    .categoryCode(categoryCode)
                    .transactionType(TransactionType.EXPENSE)
                    .memo("메모")
                    .transactionDate(DAY)
                    .amount(BigInteger.valueOf(amount))
                    .build());
        }
    }
}
