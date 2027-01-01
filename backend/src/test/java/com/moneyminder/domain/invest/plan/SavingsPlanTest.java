package com.moneyminder.domain.invest.plan;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.invest.plan.domain.SavingsAllocation;
import com.moneyminder.domain.invest.plan.domain.SavingsPlan;
import com.moneyminder.domain.invest.plan.domain.SavingsPlanPatch;
import com.moneyminder.domain.invest.plan.domain.type.PortfolioType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class SavingsPlanTest {

    private static final int CURRENT_YEAR = 2026;

    private SavingsPlan 계획(int emergencyMonths, long emergencySaved, long pensionPaid, int pensionYear,
            List<SavingsAllocation> allocations) {
        return SavingsPlan.builder()
                .userId(1L)
                .emergencyMonths(emergencyMonths)
                .emergencySaved(emergencySaved)
                .portfolioType(PortfolioType.GROWTH)
                .pensionPaid(pensionPaid)
                .pensionYear(pensionYear)
                .allocations(allocations)
                .build();
    }

    private List<SavingsAllocation> 배분(int count) {
        return IntStream.range(0, count)
                .mapToObj(index -> new SavingsAllocation("product-" + index, "상품 " + index, 100_000))
                .toList();
    }

    @DisplayName("계획이 없을 때의 기본값은 비상금 3개월 · 균형형 · 올해 연금 0원 · 배분 없음이다.")
    @Test
    void defaultPlan() {
        SavingsPlan plan = SavingsPlan.defaultOf(1L, CURRENT_YEAR);

        assertThat(plan.getId()).isNull();
        assertThat(plan.getEmergencyMonths()).isEqualTo(3);
        assertThat(plan.getEmergencySaved()).isZero();
        assertThat(plan.getPortfolioType()).isEqualTo(PortfolioType.BALANCED);
        assertThat(plan.getPensionPaid()).isZero();
        assertThat(plan.getPensionYear()).isEqualTo(CURRENT_YEAR);
        assertThat(plan.getAllocations()).isEmpty();
    }

    @DisplayName("비상금 목표는 1~12개월이다.")
    @ParameterizedTest
    @ValueSource(ints = {0, 13})
    void rejectsEmergencyMonthsOutOfRange(int emergencyMonths) {
        assertThatThrownBy(() -> 계획(emergencyMonths, 0, 0, CURRENT_YEAR, List.of()))
                .isInstanceOf(BaseException.class)
                .hasFieldOrPropertyWithValue("resultCode", ResultCode.SAVINGS_PLAN_INVALID_EMERGENCY_MONTHS);
    }

    @DisplayName("비상금 목표 1개월 · 12개월은 받는다.")
    @ParameterizedTest
    @ValueSource(ints = {1, 12})
    void acceptsEmergencyMonthsAtEdges(int emergencyMonths) {
        SavingsPlan plan = 계획(emergencyMonths, 0, 0, CURRENT_YEAR, List.of());

        assertThat(plan.getEmergencyMonths()).isEqualTo(emergencyMonths);
    }

    @DisplayName("모아 둔 비상금은 음수일 수 없다.")
    @Test
    void rejectsNegativeEmergencySaved() {
        assertThatThrownBy(() -> 계획(3, -1, 0, CURRENT_YEAR, List.of()))
                .isInstanceOf(BaseException.class)
                .hasFieldOrPropertyWithValue("resultCode", ResultCode.SAVINGS_PLAN_INVALID_EMERGENCY_SAVED);
    }

    @DisplayName("연금 납입액은 0원부터 1,800만원까지다.")
    @ParameterizedTest
    @ValueSource(longs = {-1, 18_000_001})
    void rejectsPensionPaidOutOfRange(long pensionPaid) {
        assertThatThrownBy(() -> 계획(3, 0, pensionPaid, CURRENT_YEAR, List.of()))
                .isInstanceOf(BaseException.class)
                .hasFieldOrPropertyWithValue("resultCode", ResultCode.SAVINGS_PLAN_INVALID_PENSION_PAID);
    }

    @DisplayName("경계값은 받아들인다.")
    @Test
    void acceptsBoundaries() {
        assertThatCode(() -> 계획(6, 0, 18_000_000, CURRENT_YEAR, 배분(20))).doesNotThrowAnyException();
    }

    @DisplayName("배분은 20개까지다.")
    @Test
    void rejectsTooManyAllocations() {
        assertThatThrownBy(() -> 계획(3, 0, 0, CURRENT_YEAR, 배분(21)))
                .isInstanceOf(BaseException.class)
                .hasFieldOrPropertyWithValue("resultCode", ResultCode.SAVINGS_PLAN_TOO_MANY_ALLOCATIONS);
    }

    @DisplayName("같은 상품을 두 번 배분할 수 없다.")
    @Test
    void rejectsDuplicatedProduct() {
        List<SavingsAllocation> duplicated = List.of(
                new SavingsAllocation("isa", "ISA", 300_000),
                new SavingsAllocation("isa", "ISA 추가", 100_000));

        assertThatThrownBy(() -> 계획(3, 0, 0, CURRENT_YEAR, duplicated))
                .isInstanceOf(BaseException.class)
                .hasFieldOrPropertyWithValue("resultCode", ResultCode.SAVINGS_PLAN_DUPLICATED_PRODUCT);
    }

    @DisplayName("배분 항목은 코드와 이름이 40자 이하이고 금액이 0원 이상이어야 한다.")
    @Test
    void rejectsInvalidAllocation() {
        String tooLong = "가".repeat(41);

        assertThatThrownBy(() -> new SavingsAllocation("isa", "ISA", -1)).isInstanceOf(BaseException.class)
                .hasFieldOrPropertyWithValue("resultCode", ResultCode.SAVINGS_PLAN_INVALID_ALLOCATION);
        assertThatThrownBy(() -> new SavingsAllocation(" ", "ISA", 0)).isInstanceOf(BaseException.class);
        assertThatThrownBy(() -> new SavingsAllocation("isa", null, 0)).isInstanceOf(BaseException.class);
        assertThatThrownBy(() -> new SavingsAllocation(tooLong, "ISA", 0)).isInstanceOf(BaseException.class);
        assertThatThrownBy(() -> new SavingsAllocation("isa", tooLong, 0)).isInstanceOf(BaseException.class);
        assertThatCode(() -> new SavingsAllocation("가".repeat(40), "나".repeat(40), 0)).doesNotThrowAnyException();
    }

    @DisplayName("바꾸면 통째로 갈리고 보낸 순서를 지킨다. 규칙을 어기면 바뀌지 않는다.")
    @Test
    void replaceKeepsOrderUnderSameRules() {
        SavingsPlan plan = 계획(3, 0, 0, CURRENT_YEAR, 배분(2));

        plan.patch(변경(5, 2_000_000, 6_000_000, List.of(
                new SavingsAllocation("pension", "연금저축", 500_000),
                new SavingsAllocation("isa", "ISA", 300_000))), CURRENT_YEAR);

        assertThat(plan.getEmergencyMonths()).isEqualTo(5);
        assertThat(plan.getEmergencySaved()).isEqualTo(2_000_000);
        assertThat(plan.getPortfolioType()).isEqualTo(PortfolioType.STABLE);
        assertThat(plan.getPensionPaid()).isEqualTo(6_000_000);
        assertThat(plan.getAllocations()).extracting(SavingsAllocation::productCode)
                .containsExactly("pension", "isa");
        assertThatThrownBy(() -> plan.patch(변경(13, 0, 0, List.of()), CURRENT_YEAR))
                .isInstanceOf(BaseException.class);
        assertThat(plan.getEmergencyMonths()).isEqualTo(5);
    }

    @DisplayName("연금 납입액이 지난해 것이면 올해는 0원으로 새로 센다.")
    @Test
    void rollsOverWhenPensionYearIsOld() {
        SavingsPlan plan = 계획(3, 0, 6_000_000, CURRENT_YEAR - 1, List.of());

        plan.rollOverTo(CURRENT_YEAR);

        assertThat(plan.getPensionPaid()).isZero();
        assertThat(plan.getPensionYear()).isEqualTo(CURRENT_YEAR);
    }

    @DisplayName("올해 납입액은 그대로 둔다.")
    @Test
    void keepsPensionPaidOfCurrentYear() {
        SavingsPlan plan = 계획(3, 0, 6_000_000, CURRENT_YEAR, List.of());

        plan.rollOverTo(CURRENT_YEAR);

        assertThat(plan.getPensionPaid()).isEqualTo(6_000_000);
        assertThat(plan.getPensionYear()).isEqualTo(CURRENT_YEAR);
    }

    @DisplayName("시계가 앞선 기기가 보낸 연도는 올해로 당겨, 다음에 올해 것으로 고칠 수 있다.")
    @Test
    void clampsFuturePensionYear() {
        SavingsPlan plan = SavingsPlan.defaultOf(1L, CURRENT_YEAR);

        plan.patch(연금(1_000_000, CURRENT_YEAR + 4), CURRENT_YEAR);
        plan.patch(연금(2_000_000, CURRENT_YEAR), CURRENT_YEAR);

        assertThat(plan.getPensionYear()).isEqualTo(CURRENT_YEAR);
        assertThat(plan.getPensionPaid()).isEqualTo(2_000_000);
    }

    @DisplayName("이미 앞선 연도로 저장된 계획도 올해로 되돌아온다.")
    @Test
    void recoversStoredFutureYear() {
        SavingsPlan plan = 계획(3, 0, 1_000_000, CURRENT_YEAR + 4, List.of());

        plan.patch(연금(2_000_000, CURRENT_YEAR), CURRENT_YEAR);

        assertThat(plan.getPensionPaid()).isEqualTo(2_000_000);
    }

    @DisplayName("지난해 납입액은 올해 적어 둔 납입액을 덮지 않는다.")
    @Test
    void lastYearDoesNotOverwriteThisYear() {
        SavingsPlan plan = 계획(3, 0, 6_000_000, CURRENT_YEAR, List.of());

        plan.patch(연금(1_000_000, CURRENT_YEAR - 1), CURRENT_YEAR);

        assertThat(plan.getPensionPaid()).isEqualTo(6_000_000);
    }

    private static SavingsPlanPatch 연금(long pensionPaid, int pensionYear) {
        return SavingsPlanPatch.builder().pensionPaid(pensionPaid).pensionYear(pensionYear).build();
    }

    private static SavingsPlanPatch 변경(int emergencyMonths, long emergencySaved, long pensionPaid,
            List<SavingsAllocation> allocations) {
        return SavingsPlanPatch.builder()
                .emergencyMonths(emergencyMonths)
                .emergencySaved(emergencySaved)
                .portfolioType(PortfolioType.STABLE)
                .pensionPaid(pensionPaid)
                .pensionYear(CURRENT_YEAR)
                .allocations(allocations)
                .build();
    }
}
