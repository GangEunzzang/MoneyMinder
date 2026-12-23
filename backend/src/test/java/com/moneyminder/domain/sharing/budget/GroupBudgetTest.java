package com.moneyminder.domain.sharing.budget;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.sharing.budget.domain.BudgetStatus;
import com.moneyminder.domain.sharing.budget.domain.CategoryUsage;
import com.moneyminder.domain.sharing.budget.domain.GroupBudget;
import com.moneyminder.domain.sharing.budget.domain.MonthSpending;
import com.moneyminder.domain.sharing.budget.domain.SharedRecord;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class GroupBudgetTest {

    private static final YearMonth DECEMBER = YearMonth.of(2026, 12);

    private final AtomicLong ids = new AtomicLong();

    @DisplayName("예산은 1원 이상으로 정하고 바꿀 수 있다.")
    @Test
    void whenSetAndChange_thenAmount() {
        GroupBudget budget = GroupBudget.set(1L, DECEMBER, won(1_500_000));

        budget.changeAmount(won(2_000_000));

        assertThat(budget.getGroupId()).isEqualTo(1L);
        assertThat(budget.getMonth()).isEqualTo(DECEMBER);
        assertThat(budget.getAmount()).isEqualTo(won(2_000_000));
    }

    @DisplayName("0원 · 음수 · 빈 금액은 예산으로 정할 수 없다.")
    @ParameterizedTest
    @ValueSource(longs = {0, -1})
    void whenNotPositive_thenRejected(long amount) {
        GroupBudget budget = GroupBudget.set(1L, DECEMBER, won(1_000));

        assertThatThrownBy(() -> GroupBudget.set(1L, DECEMBER, won(amount)))
                .isInstanceOf(BaseException.class)
                .extracting("resultCode").isEqualTo(ResultCode.GROUP_BUDGET_INVALID_AMOUNT);
        assertThatThrownBy(() -> budget.changeAmount(won(amount)))
                .extracting("resultCode").isEqualTo(ResultCode.GROUP_BUDGET_INVALID_AMOUNT);
        assertThatThrownBy(() -> budget.changeAmount(null))
                .extracting("resultCode").isEqualTo(ResultCode.GROUP_BUDGET_INVALID_AMOUNT);
        assertThat(budget.getAmount()).isEqualTo(won(1_000));
    }

    @DisplayName("남은 예산은 쓴 만큼 줄고 넘게 쓰면 음수다. 쓴 비율은 내림하고 넘게 쓰면 100 을 넘는다.")
    @Test
    void whenSpent_thenRemainingAndPercent() {
        GroupBudget budget = GroupBudget.set(1L, DECEMBER, won(1_500_000));

        assertThat(budget.remainingAfter(won(750_000))).isEqualTo(won(750_000));
        assertThat(budget.percentUsedBy(won(750_000))).isEqualTo(50);
        assertThat(budget.percentUsedBy(won(1_499_999))).isEqualTo(99);
        assertThat(budget.remainingAfter(won(1_800_000))).isEqualTo(won(-300_000));
        assertThat(budget.percentUsedBy(won(1_800_000))).isEqualTo(120);
        assertThat(GroupBudget.set(1L, DECEMBER, won(1)).percentUsedBy(won(9_000_000_000L)))
                .isEqualTo(Integer.MAX_VALUE);
    }

    @DisplayName("남은 날은 이번 달이면 오늘을 넣어 세고, 지난달은 0, 다음 달은 그 달 날 수다.")
    @Test
    void whenDaysLeft_thenCountedFromToday() {
        LocalDate december11 = LocalDate.of(2026, 12, 11);

        assertThat(status(DECEMBER, december11).daysLeft()).isEqualTo(21);
        assertThat(status(DECEMBER, LocalDate.of(2026, 12, 31)).daysLeft()).isEqualTo(1);
        assertThat(status(YearMonth.of(2026, 11), december11).daysLeft()).isZero();
        assertThat(status(YearMonth.of(2027, 2), december11).daysLeft()).isEqualTo(28);
    }

    @DisplayName("예산이 없으면 금액 · 남은 예산 · 비율은 비고, 쓴 돈과 남은 날은 보인다.")
    @Test
    void whenNoBudget_thenOnlySpent() {
        BudgetStatus status = BudgetStatus.of(Optional.empty(), won(30_000), DECEMBER, LocalDate.of(2026, 12, 11));

        assertThat(status.amount()).isNull();
        assertThat(status.remaining()).isNull();
        assertThat(status.percentUsed()).isNull();
        assertThat(status.spent()).isEqualTo(won(30_000));
        assertThat(status.daysLeft()).isEqualTo(21);
    }

    @DisplayName("공유한 수입은 쓴 돈에 더하지 않고 따로 합친다.")
    @Test
    void whenIncomeShared_thenNotSpent() {
        MonthSpending spending = MonthSpending.of(List.of(
                expense("DC006", "식비", 186_400, 10),
                income(30_000, 9)));

        assertThat(spending.spent()).isEqualTo(won(186_400));
        assertThat(spending.income()).isEqualTo(won(30_000));
        assertThat(spending.expenseCount()).isEqualTo(1);
    }

    @DisplayName("카테고리별 사용은 큰 금액 순이고, 기본 카테고리가 아닌 것은 코드와 상관없이 그 외로 모아 맨 뒤에 둔다. 비율은 반올림한다.")
    @Test
    void whenCategoryUsage_thenDefaultsDescThenOthers() {
        MonthSpending spending = MonthSpending.of(List.of(
                expense("DC006", "식비", 186_400, 10),
                expense("DC006", "식비", 80_300, 9),
                expense("DC010", "생활용품", 319_500, 8),
                custom("CC1", "반려동물", 64_000, 8),
                custom("DC999", "구독", 17_000, 7),
                custom("DEFAULT_CODE", "기본 카테고리", 3_000, 6),
                income(30_000, 5)));

        List<CategoryUsage> usages = spending.categoryUsages();

        assertThat(usages).extracting(CategoryUsage::categoryCode).containsExactly("DC010", "DC006", "OTHERS");
        assertThat(usages).extracting(CategoryUsage::categoryName).containsExactly("생활용품", "식비", "그 외");
        assertThat(usages).extracting(CategoryUsage::count).containsExactly(1, 2, 3);
        assertThat(usages).extracting(CategoryUsage::amount)
                .containsExactly(won(319_500), won(266_700), won(84_000));
        assertThat(usages).extracting(CategoryUsage::percent).containsExactly(48, 40, 13);
    }

    @DisplayName("쓴 돈이 없으면 카테고리 사용은 비어 있다.")
    @Test
    void whenNothingSpent_thenNoUsage() {
        MonthSpending spending = MonthSpending.of(List.of(income(30_000, 5)));

        assertThat(spending.categoryUsages()).isEmpty();
        assertThat(spending.spent()).isEqualTo(BigInteger.ZERO);
    }

    private BudgetStatus status(YearMonth month, LocalDate today) {
        return BudgetStatus.of(Optional.of(GroupBudget.set(1L, month, won(1_000))), BigInteger.ZERO, month, today);
    }

    private SharedRecord expense(String code, String name, long amount, int day) {
        return record(code, name, "EXPENSE", true, amount, day);
    }

    private SharedRecord custom(String code, String name, long amount, int day) {
        return record(code, name, "EXPENSE", false, amount, day);
    }

    private SharedRecord income(long amount, int day) {
        return record("DC001", "급여", "INCOME", true, amount, day);
    }

    private SharedRecord record(String code, String name, String type, boolean defaultCategory, long amount,
            int day) {
        return SharedRecord.builder()
                .accountId(ids.incrementAndGet())
                .amount(won(amount))
                .transactionDate(DECEMBER.atDay(day))
                .categoryCode(code)
                .categoryName(name)
                .categoryType(type)
                .defaultCategory(defaultCategory)
                .merchant("가게")
                .sharerUserId(1L)
                .sharerName("지민")
                .build();
    }

    private static BigInteger won(long amount) {
        return BigInteger.valueOf(amount);
    }
}
