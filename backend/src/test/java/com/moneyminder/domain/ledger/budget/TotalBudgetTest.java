package com.moneyminder.domain.ledger.budget;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;

import com.moneyminder.domain.ledger.budget.adapter.out.persistence.repository.BudgetJpaRepository;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceCreateReq;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceSearchReq;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceUpdateReq;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.response.BudgetRes;
import com.moneyminder.domain.ledger.budget.application.port.out.BudgetRepository;
import com.moneyminder.domain.ledger.budget.application.service.BudgetService;
import com.moneyminder.domain.ledger.category.application.port.out.CategoryRepository;
import com.moneyminder.domain.ledger.category.domain.Category;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import java.math.BigInteger;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;

/**
 * 앱의 "월 예산" 은 카테고리가 없는 총액이다. 카테고리를 필수로 두면 그 값을 서버에 담을 수 없다.
 */
@SpringBootTest
class TotalBudgetTest {

    private static final Long USER_ID = 9004L;
    private static final String CATEGORY_CODE = "TBT001";

    @Autowired
    private BudgetService budgetService;

    @Autowired
    private BudgetRepository budgetRepository;

    @Autowired
    private BudgetJpaRepository budgetJpaRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @BeforeEach
    void setUp() {
        budgetJpaRepository.deleteAllInBatch();

        if (categoryRepository.findByCategoryCode(CATEGORY_CODE).isEmpty()) {
            categoryRepository.save(Category.builder()
                    .categoryCode(CATEGORY_CODE)
                    .categoryName("테스트카테고리")
                    .categoryType(CategoryType.EXPENSE)
                    .isCustom(true)
                    .userId(USER_ID)
                    .description("설명")
                    .build());
        }
    }

    private BudgetServiceCreateReq 예산(String categoryCode, long amount) {
        return BudgetServiceCreateReq.builder()
                .year(2026)
                .month(8)
                .userId(USER_ID)
                .categoryCode(categoryCode)
                .amount(BigInteger.valueOf(amount))
                .build();
    }

    @DisplayName("카테고리 없이 그 달 총액을 세울 수 있다.")
    @Test
    void whenNoCategory_thenTotalBudget() {
        BudgetRes response = budgetService.create(예산(null, 1_200_000));

        assertThat(response.categoryCode()).isNull();
        assertThat(response.amount()).isEqualTo(BigInteger.valueOf(1_200_000));
    }

    @DisplayName("총액 예산도 목록에 나온다. 카테고리가 없다고 빠지지 않는다.")
    @Test
    void whenTotalBudget_thenListed() {
        budgetService.create(예산(null, 1_200_000));

        List<BudgetRes> found = budgetService.getByUserIdAndSearch(USER_ID,
                BudgetServiceSearchReq.builder().year(2026).month(8).build());

        assertThat(found).hasSize(1);
        assertThat(found.get(0).categoryCode()).isNull();
    }

    @DisplayName("총액과 카테고리별 예산은 같은 달에 함께 선다.")
    @Test
    void whenTotalAndCategory_thenBothKept() {
        budgetService.create(예산(null, 1_200_000));

        assertThatCode(() -> budgetService.create(예산(CATEGORY_CODE, 300_000)))
                .doesNotThrowAnyException();

        List<BudgetRes> found = budgetService.getByUserIdAndSearch(USER_ID,
                BudgetServiceSearchReq.builder().year(2026).month(8).build());

        assertThat(found).hasSize(2);
    }

    @DisplayName("총액 예산을 두 번 세우면 한 건으로 남고 나중 금액이 된다. 카테고리 예산은 그대로다.")
    @Test
    void whenTotalTwice_thenAmountChanged() {
        budgetService.create(예산(null, 1_200_000));
        budgetService.create(예산(CATEGORY_CODE, 300_000));

        budgetService.create(예산(null, 900_000));

        assertThat(budgetService.getByUserIdAndSearch(USER_ID,
                BudgetServiceSearchReq.builder().year(2026).month(8).build()))
                .extracting(BudgetRes::categoryCode, BudgetRes::amount)
                .containsExactlyInAnyOrder(tuple(null, BigInteger.valueOf(900_000)),
                        tuple(CATEGORY_CODE, BigInteger.valueOf(300_000)));
    }

    @DisplayName("같은 달 총액 예산은 저장소에도 두 번 들어가지 못한다. 카테고리가 없어도 유니크 제약이 막는다.")
    @Test
    void whenTotalSavedTwice_thenUniqueViolation() {
        budgetRepository.save(예산(null, 1_200_000).toDomain());

        assertThatThrownBy(() -> budgetRepository.save(예산(null, 900_000).toDomain()))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> {
            budgetRepository.save(예산(CATEGORY_CODE, 300_000).toDomain());
            budgetRepository.save(예산(CATEGORY_CODE, 400_000).toDomain());
        }).isInstanceOf(DataIntegrityViolationException.class);
    }

    @DisplayName("카테고리가 지워진 예산은 총액 예산으로 읽히지 않게 목록에서 빠지고, 단건·수정 응답에는 카테고리 없이 나간다.")
    @Test
    void whenCategoryDeleted_thenHiddenFromList() {
        Category doomed = categoryRepository.save(Category.builder()
                .categoryCode("TBT-DOOMED")
                .categoryName("지워질카테고리")
                .categoryType(CategoryType.EXPENSE)
                .isCustom(true)
                .userId(USER_ID)
                .description("설명")
                .build());
        Long budgetId = budgetService.create(예산(doomed.getCategoryCode(), 300_000)).budgetId();
        categoryRepository.delete(doomed);

        List<BudgetRes> listed = budgetService.getByUserIdAndSearch(USER_ID,
                BudgetServiceSearchReq.builder().year(2026).month(8).build());
        BudgetRes detail = budgetService.getById(budgetId, USER_ID);
        BudgetRes updated = budgetService.update(BudgetServiceUpdateReq.builder()
                .budgetId(budgetId)
                .userId(USER_ID)
                .amount(BigInteger.valueOf(500_000))
                .build());

        assertThat(listed).isEmpty();
        assertThat(detail.categoryCode()).isNull();
        assertThat(updated.categoryCode()).isNull();
        assertThat(updated.categoryName()).isNull();
        assertThat(updated.categoryType()).isNull();
    }
}
