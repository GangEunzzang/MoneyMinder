package com.moneyminder.domain.invest.policy;

import static com.moneyminder.domain.invest.policy.domain.type.ConditionKey.AGE;
import static com.moneyminder.domain.invest.policy.domain.type.ConditionKey.HOUSEHOLD;
import static com.moneyminder.domain.invest.policy.domain.type.ConditionKey.INCOME;
import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.domain.invest.policy.domain.ApplicantProfile;
import com.moneyminder.domain.invest.policy.domain.Eligibility;
import com.moneyminder.domain.invest.policy.domain.EligibilityCondition;
import com.moneyminder.domain.invest.policy.domain.PolicyProduct;
import com.moneyminder.domain.invest.policy.domain.type.ContributionType;
import com.moneyminder.domain.invest.policy.domain.type.Verdict;
import java.time.LocalDate;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class PolicyProductTest {

    private static final int CURRENT_YEAR = 2026;

    private final PolicyProduct youth = PolicyProduct.builder()
            .code("youth")
            .name("청년미래적금")
            .monthlyLimit(500_000)
            .months(36)
            .ageMin(19)
            .ageMax(34)
            .incomeMax(75_000_000)
            .generalIncomeMax(60_000_000)
            .preferredIncomeMax(36_000_000)
            .generalRate(0.06)
            .preferredRate(0.12)
            .recruiting(false)
            .roundNote("3차 모집은 2027년 1분기 예정이에요")
            .asOf(LocalDate.of(2026, 12, 6))
            .source("금융위원회 2026년 9월 16일 보도자료")
            .build();

    private Eligibility 판정(int age, long annualSalary, boolean smeWorker) {
        return youth.judge(new ApplicantProfile(CURRENT_YEAR - age, annualSalary, smeWorker), CURRENT_YEAR);
    }

    private Verdict verdictOf(Eligibility eligibility, com.moneyminder.domain.invest.policy.domain.type.ConditionKey key) {
        return eligibility.conditions().stream()
                .filter(condition -> condition.key() == key)
                .map(EligibilityCondition::verdict)
                .findFirst()
                .orElseThrow();
    }

    @DisplayName("프로필이 없으면 나이·소득은 입력이 필요하고 기여금은 알 수 없다. 비율은 일반형을 보여 준다.")
    @Test
    void withoutProfile() {
        Eligibility eligibility = youth.judge(null, CURRENT_YEAR);

        assertThat(eligibility.profileEntered()).isFalse();
        assertThat(eligibility.conditions()).extracting(EligibilityCondition::key)
                .containsExactly(AGE, INCOME, HOUSEHOLD);
        assertThat(verdictOf(eligibility, AGE)).isEqualTo(Verdict.NEED_INPUT);
        assertThat(verdictOf(eligibility, INCOME)).isEqualTo(Verdict.NEED_INPUT);
        assertThat(verdictOf(eligibility, HOUSEHOLD)).isEqualTo(Verdict.SELF_CHECK);
        assertThat(eligibility.contributionType()).isEqualTo(ContributionType.UNKNOWN);
        assertThat(eligibility.contributionRate()).isEqualTo(0.06);
    }

    @DisplayName("나이는 하한과 상한을 포함한다.")
    @Test
    void ageBoundaries() {
        assertThat(verdictOf(판정(18, 30_000_000, false), AGE)).isEqualTo(Verdict.NOT_MET);
        assertThat(verdictOf(판정(19, 30_000_000, false), AGE)).isEqualTo(Verdict.MET);
        assertThat(verdictOf(판정(34, 30_000_000, false), AGE)).isEqualTo(Verdict.MET);
        assertThat(verdictOf(판정(35, 30_000_000, false), AGE)).isEqualTo(Verdict.NOT_MET);
    }

    @DisplayName("소득은 상한을 포함한다. 가구 조건은 언제나 직접 확인이다.")
    @Test
    void incomeBoundary() {
        Eligibility atLimit = 판정(30, 75_000_000, false);
        Eligibility overLimit = 판정(30, 75_000_001, false);

        assertThat(atLimit.profileEntered()).isTrue();
        assertThat(verdictOf(atLimit, INCOME)).isEqualTo(Verdict.MET);
        assertThat(verdictOf(overLimit, INCOME)).isEqualTo(Verdict.NOT_MET);
        assertThat(verdictOf(atLimit, HOUSEHOLD)).isEqualTo(Verdict.SELF_CHECK);
        assertThat(verdictOf(overLimit, HOUSEHOLD)).isEqualTo(Verdict.SELF_CHECK);
    }

    @DisplayName("나이가 맞지 않으면 대상이 아니고 기여금은 0 이다. 중소기업 재직자여도 같다.")
    @Test
    void ineligibleByAge() {
        Eligibility eligibility = 판정(35, 30_000_000, true);

        assertThat(verdictOf(eligibility, INCOME)).isEqualTo(Verdict.MET);
        assertThat(eligibility.contributionType()).isEqualTo(ContributionType.INELIGIBLE);
        assertThat(eligibility.contributionRate()).isZero();
    }

    @DisplayName("소득이 가입 상한을 넘으면 대상이 아니고 기여금은 0 이다.")
    @Test
    void ineligibleByIncome() {
        Eligibility eligibility = 판정(30, 75_000_001, false);

        assertThat(verdictOf(eligibility, AGE)).isEqualTo(Verdict.MET);
        assertThat(eligibility.contributionType()).isEqualTo(ContributionType.INELIGIBLE);
        assertThat(eligibility.contributionRate()).isZero();
    }

    @DisplayName("중소기업 재직자이고 소득이 우대 상한 이하면 우대형이다.")
    @Test
    void preferred() {
        Eligibility eligibility = 판정(30, 36_000_000, true);

        assertThat(eligibility.contributionType()).isEqualTo(ContributionType.PREFERRED);
        assertThat(eligibility.contributionRate()).isEqualTo(0.12);
    }

    @DisplayName("중소기업 재직자여도 소득이 우대 상한을 넘으면 일반형이다.")
    @Test
    void smeOverPreferredLimitIsGeneral() {
        Eligibility eligibility = 판정(30, 36_000_001, true);

        assertThat(eligibility.contributionType()).isEqualTo(ContributionType.GENERAL);
        assertThat(eligibility.contributionRate()).isEqualTo(0.06);
    }

    @DisplayName("중소기업 재직자가 아니면 소득이 낮아도 일반형이다.")
    @Test
    void nonSmeIsGeneral() {
        Eligibility low = 판정(30, 20_000_000, false);
        Eligibility atLimit = 판정(30, 60_000_000, false);

        assertThat(low.contributionType()).isEqualTo(ContributionType.GENERAL);
        assertThat(atLimit.contributionType()).isEqualTo(ContributionType.GENERAL);
        assertThat(atLimit.contributionRate()).isEqualTo(0.06);
    }

    @DisplayName("가입은 되지만 소득이 일반형 상한을 넘으면 기여금이 없다.")
    @Test
    void eligibleWithoutContribution() {
        Eligibility eligibility = 판정(30, 60_000_001, true);

        assertThat(verdictOf(eligibility, AGE)).isEqualTo(Verdict.MET);
        assertThat(verdictOf(eligibility, INCOME)).isEqualTo(Verdict.MET);
        assertThat(eligibility.contributionType()).isEqualTo(ContributionType.NONE);
        assertThat(eligibility.contributionRate()).isZero();
    }
}
