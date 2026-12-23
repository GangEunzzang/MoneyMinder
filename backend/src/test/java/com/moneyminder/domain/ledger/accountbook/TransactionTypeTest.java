package com.moneyminder.domain.ledger.accountbook;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookQuery;
import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookUseCase;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceAutoRecordReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceCreateReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceSearchReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceUpdateReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookMonthSummaryRes;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookRes;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookYearSummaryRes;
import com.moneyminder.domain.ledger.accountbook.application.port.out.AccountBookRepository;
import com.moneyminder.domain.ledger.accountbook.application.port.out.CategoryReader;
import com.moneyminder.domain.ledger.accountbook.domain.AccountBookCategory;
import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import com.moneyminder.domain.ledger.category.application.port.in.CategoryUseCase;
import com.moneyminder.domain.ledger.category.application.port.in.dto.request.CategoryServiceCreateReq;
import com.moneyminder.domain.ledger.category.application.port.in.dto.request.CategoryServiceUpdateReq;
import com.moneyminder.domain.ledger.category.application.port.in.dto.response.CategoryRes;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.PaymentMethodUseCase;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServiceCreateReq;
import com.moneyminder.domain.ledger.paymentmethod.domain.type.PaymentKind;
import com.moneyminder.domain.ledger.recurring.application.port.in.RecurringUseCase;
import com.moneyminder.domain.ledger.recurring.application.port.in.dto.request.RecurringServiceCreateReq;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * 거래는 기록될 때의 수입/지출 구분을 스스로 갖는다. 카테고리를 나중에 고치거나 지워도 지난 합계는 그대로여야 한다.
 */
@SpringBootTest
class TransactionTypeTest {

    private static final Long USER_ID = 9003L;
    private static final LocalDate DATE = LocalDate.of(2026, 8, 15);
    private static final BigInteger AMOUNT = BigInteger.valueOf(30_000);

    @Autowired
    private AccountBookUseCase accountBookUseCase;

    @Autowired
    private AccountBookQuery accountBookQuery;

    @Autowired
    private AccountBookRepository accountBookRepository;

    @Autowired
    private CategoryUseCase categoryUseCase;

    @Autowired
    private PaymentMethodUseCase paymentMethodUseCase;

    @Autowired
    private RecurringUseCase recurringUseCase;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @SpyBean
    private CategoryReader categoryReader;

    private CategoryRes expenseCategory;

    @BeforeEach
    void setUp() {
        jdbcTemplate.update("DELETE FROM account_book WHERE user_id = ?", USER_ID);
        jdbcTemplate.update("DELETE FROM category WHERE user_id = ?", USER_ID);

        expenseCategory = 카테고리("식비", CategoryType.EXPENSE);
    }

    private CategoryRes 카테고리(String name, CategoryType type) {
        return categoryUseCase.create(CategoryServiceCreateReq.builder()
                .categoryName(name)
                .categoryType(type)
                .description("설명")
                .userId(USER_ID)
                .build());
    }

    private AccountBookRes 거래_기록(String categoryCode) {
        return accountBookUseCase.create(AccountBookServiceCreateReq.builder()
                .userId(USER_ID)
                .categoryCode(categoryCode)
                .amount(AMOUNT)
                .transactionDate(DATE)
                .memo("메모")
                .build());
    }

    private void 카테고리_유형_변경(CategoryRes category, CategoryType type) {
        categoryUseCase.update(CategoryServiceUpdateReq.builder()
                .categoryId(category.categoryId())
                .categoryName(category.categoryName())
                .categoryType(type)
                .description(category.description())
                .userId(USER_ID)
                .build());
    }

    private AccountBookServiceUpdateReq 수정_요청(Long accountId, String categoryCode) {
        return AccountBookServiceUpdateReq.builder()
                .accountId(accountId)
                .userId(USER_ID)
                .categoryCode(categoryCode)
                .amount(AMOUNT)
                .transactionDate(DATE)
                .memo("메모")
                .build();
    }

    private void 지출_합계가_그대로다() {
        AccountBookMonthSummaryRes month = accountBookQuery.getMonthSummary(USER_ID, DATE.getYear(), DATE.getMonthValue());
        AccountBookYearSummaryRes year = accountBookQuery.getYearSummary(USER_ID, DATE.getYear());

        assertThat(month.monthTotalExpense()).isEqualTo(AMOUNT);
        assertThat(month.monthTotalIncome()).isEqualTo(BigInteger.ZERO);
        assertThat(year.yearTotalExpense()).isEqualTo(AMOUNT);
        assertThat(year.yearTotalIncome()).isEqualTo(BigInteger.ZERO);
        assertThat(year.monthlySummary().get(DATE.getMonthValue()).monthTotalExpense()).isEqualTo(AMOUNT);
    }

    @DisplayName("거래는 기록할 때의 카테고리 유형을 갖는다.")
    @Test
    void whenCreate_thenTypeComesFromCategory() {
        AccountBookRes created = 거래_기록(expenseCategory.categoryCode());

        assertThat(accountBookRepository.getById(created.accountId()).getTransactionType())
                .isEqualTo(TransactionType.EXPENSE);
        지출_합계가_그대로다();
    }

    @DisplayName("카테고리의 수입·지출 구분은 바꿀 수 없고, 시도해도 지난 합계는 지출로 남는다.")
    @Test
    void whenCategoryTypeChanges_thenRejectedAndPastTotalsStay() {
        거래_기록(expenseCategory.categoryCode());

        assertThatThrownBy(() -> 카테고리_유형_변경(expenseCategory, CategoryType.INCOME))
                .isInstanceOf(BaseException.class)
                .hasMessage(ResultCode.CATEGORY_TYPE_IMMUTABLE.getMessage());

        지출_합계가_그대로다();
    }

    @DisplayName("남이 만든 카테고리로는 거래를 기록하지 못한다.")
    @Test
    void whenCreateWithOthersCategory_thenRejected() {
        assertThatThrownBy(() -> accountBookUseCase.create(AccountBookServiceCreateReq.builder()
                .userId(USER_ID + 1)
                .categoryCode(expenseCategory.categoryCode())
                .amount(AMOUNT)
                .transactionDate(DATE)
                .memo("메모")
                .build()))
                .isInstanceOf(BaseException.class)
                .hasMessage(ResultCode.CATEGORY_NOT_FOUND.getMessage());
    }

    @DisplayName("남의 결제수단이 딸려 오면 결제수단만 비우고 기록하고, 내 결제수단이면 그대로 기록한다.")
    @Test
    void whenCreateWithOthersPaymentMethod_thenRecordedWithoutIt() {
        Long othersMethodId = paymentMethodUseCase.create(PaymentMethodServiceCreateReq.builder()
                .userId(USER_ID + 1).name("남의카드").kind(PaymentKind.CARD).build()).paymentMethodId();
        Long myMethodId = paymentMethodUseCase.create(PaymentMethodServiceCreateReq.builder()
                .userId(USER_ID).name("내카드").kind(PaymentKind.CARD).build()).paymentMethodId();

        assertThat(accountBookUseCase.create(결제수단_거래(othersMethodId)).paymentMethodId()).isNull();
        assertThat(accountBookUseCase.create(결제수단_거래(myMethodId)).paymentMethodId()).isEqualTo(myMethodId);
    }

    @DisplayName("고정지출도 남의 카테고리는 거절하고, 남의 결제수단은 비우고 저장한다.")
    @Test
    void whenRecurringWithOthersReferences_thenNeverLinked() {
        Long othersMethodId = paymentMethodUseCase.create(PaymentMethodServiceCreateReq.builder()
                .userId(USER_ID + 1).name("남의카드").kind(PaymentKind.CARD).build()).paymentMethodId();

        assertThatThrownBy(() -> recurringUseCase.create(고정지출(USER_ID + 1, null)))
                .isInstanceOf(BaseException.class)
                .hasMessage(ResultCode.CATEGORY_NOT_FOUND.getMessage());
        assertThat(recurringUseCase.create(고정지출(USER_ID, othersMethodId)).paymentMethodId()).isNull();
        assertThat(recurringUseCase.create(고정지출(USER_ID, null)).recurringId()).isNotNull();
    }

    @DisplayName("지운 결제수단으로 낸 기록도 고칠 수 있고, 고칠 때 남의 결제수단이 딸려 오면 결제수단만 비운다.")
    @Test
    void whenUpdateWithUnownedPaymentMethod_thenStillUpdated() {
        Long deletedMethodId = paymentMethodUseCase.create(PaymentMethodServiceCreateReq.builder()
                .userId(USER_ID).name("지울카드").kind(PaymentKind.CARD).build()).paymentMethodId();
        Long othersMethodId = paymentMethodUseCase.create(PaymentMethodServiceCreateReq.builder()
                .userId(USER_ID + 1).name("남의카드").kind(PaymentKind.CARD).build()).paymentMethodId();
        Long accountId = accountBookUseCase.create(결제수단_거래(deletedMethodId)).accountId();
        paymentMethodUseCase.delete(deletedMethodId, USER_ID);

        AccountBookServiceUpdateReq change = 수정_요청(accountId, expenseCategory.categoryCode());

        assertThat(accountBookUseCase.update(change.withPaymentMethodId(deletedMethodId)).paymentMethodId())
                .isEqualTo(deletedMethodId);
        assertThat(accountBookUseCase.update(change.withPaymentMethodId(othersMethodId)).paymentMethodId()).isNull();
    }

    @DisplayName("다른 기기에서 카테고리를 지운 줄 모르고 고쳐도 고친 값이 남고 지출은 지출로 남는다.")
    @Test
    void whenUpdateWithDeletedCategory_thenKeepsType() {
        Long accountId = 거래_기록(expenseCategory.categoryCode()).accountId();
        categoryUseCase.delete(expenseCategory.categoryId(), USER_ID);

        accountBookUseCase.update(수정_요청(accountId, expenseCategory.categoryCode()));

        지출_합계가_그대로다();
    }

    private AccountBookServiceCreateReq 결제수단_거래(Long paymentMethodId) {
        return AccountBookServiceCreateReq.builder()
                .userId(USER_ID)
                .categoryCode(expenseCategory.categoryCode())
                .amount(AMOUNT)
                .transactionDate(DATE)
                .memo("메모")
                .paymentMethodId(paymentMethodId)
                .build();
    }

    private RecurringServiceCreateReq 고정지출(Long userId, Long paymentMethodId) {
        return RecurringServiceCreateReq.builder()
                .userId(userId)
                .name("구독")
                .amount(AMOUNT)
                .cycleDay(10)
                .categoryCode(expenseCategory.categoryCode())
                .paymentMethodId(paymentMethodId)
                .build();
    }

    @DisplayName("카테고리를 지워도 지난 합계는 그대로다.")
    @Test
    void whenCategoryDeleted_thenPastTotalsStay() {
        거래_기록(expenseCategory.categoryCode());

        categoryUseCase.delete(expenseCategory.categoryId(), USER_ID);

        지출_합계가_그대로다();
    }

    @DisplayName("거래를 다른 카테고리로 옮기면 유형이 새 카테고리를 따른다.")
    @Test
    void whenUpdateWithOtherCategory_thenTypeFollows() {
        AccountBookRes created = 거래_기록(expenseCategory.categoryCode());
        CategoryRes incomeCategory = 카테고리("급여", CategoryType.INCOME);

        accountBookUseCase.update(수정_요청(created.accountId(), incomeCategory.categoryCode()));

        AccountBookMonthSummaryRes month = accountBookQuery.getMonthSummary(USER_ID, DATE.getYear(), DATE.getMonthValue());

        assertThat(accountBookRepository.getById(created.accountId()).getTransactionType())
                .isEqualTo(TransactionType.INCOME);
        assertThat(month.monthTotalIncome()).isEqualTo(AMOUNT);
        assertThat(month.monthTotalExpense()).isEqualTo(BigInteger.ZERO);
    }

    @DisplayName("자동기록은 카테고리 유형을 따르고, 카테고리가 없으면 기타로 남는다.")
    @Test
    void whenAutoRecord_thenTypeFromCategoryOrEtc() {
        accountBookUseCase.autoRecord(new AccountBookServiceAutoRecordReq(USER_ID, expenseCategory.categoryCode(),
                AMOUNT, DATE, "넷플릭스", null, "r1.1.2026-07"));
        accountBookUseCase.autoRecord(new AccountBookServiceAutoRecordReq(USER_ID, "없는카테고리", AMOUNT, DATE,
                "넷플릭스", null, "r1.2.2026-07"));

        assertThat(accountBookRepository.findByUserId(USER_ID))
                .extracting("transactionType")
                .containsExactlyInAnyOrder(TransactionType.EXPENSE, TransactionType.ETC);
    }

    @DisplayName("목록은 카테고리 이름을 담고, 카테고리는 요청 한 번에 한 번만 묻는다.")
    @Test
    void whenList_thenCategoryNamesWithSingleLookup() {
        CategoryRes incomeCategory = 카테고리("급여", CategoryType.INCOME);
        거래_기록(expenseCategory.categoryCode());
        거래_기록(expenseCategory.categoryCode());
        거래_기록(incomeCategory.categoryCode());
        clearInvocations(categoryReader);

        List<AccountBookRes> found = accountBookQuery.getByUserIdAndSearch(USER_ID,
                AccountBookServiceSearchReq.builder().build());

        assertThat(found).extracting("categoryName").containsExactlyInAnyOrder("식비", "식비", "급여");
        assertThat(found).extracting("categoryType")
                .containsExactlyInAnyOrder(TransactionType.EXPENSE, TransactionType.EXPENSE, TransactionType.INCOME);
        verify(categoryReader, times(1)).findByCodes(any());
    }

    @DisplayName("카테고리가 지워진 거래는 목록에서 기본 카테고리로 나온다.")
    @Test
    void whenCategoryDeleted_thenListedAsUnclassified() {
        거래_기록(expenseCategory.categoryCode());
        categoryUseCase.delete(expenseCategory.categoryId(), USER_ID);

        List<AccountBookRes> found = accountBookQuery.getByUserId(USER_ID);

        assertThat(found).hasSize(1);
        assertThat(found.get(0).categoryCode()).isEqualTo(AccountBookCategory.UNCLASSIFIED_CODE);
        assertThat(found.get(0).categoryName()).isEqualTo(AccountBookCategory.UNCLASSIFIED_NAME);
        assertThat(found.get(0).categoryType()).isEqualTo(TransactionType.EXPENSE);
    }

    @DisplayName("수입 카테고리를 지워도 그 거래는 목록에서 수입으로 남아 합계와 어긋나지 않는다.")
    @Test
    void whenIncomeCategoryDeleted_thenListedTypeMatchesTotals() {
        CategoryRes incomeCategory = 카테고리("부업", CategoryType.INCOME);
        거래_기록(incomeCategory.categoryCode());
        categoryUseCase.delete(incomeCategory.categoryId(), USER_ID);

        List<AccountBookRes> found = accountBookQuery.getByUserId(USER_ID);
        AccountBookMonthSummaryRes month = accountBookQuery.getMonthSummary(USER_ID, DATE.getYear(), DATE.getMonthValue());

        assertThat(found.get(0).categoryType()).isEqualTo(TransactionType.INCOME);
        assertThat(month.monthTotalIncome()).isEqualTo(AMOUNT);
    }
}
