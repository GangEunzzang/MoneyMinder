package com.moneyminder.domain.invest.profile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.invest.profile.domain.InvestProfile;
import com.moneyminder.domain.invest.profile.domain.InvestProfileChange;
import com.moneyminder.domain.invest.profile.domain.type.WorkType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class InvestProfileTest {

    private static final int CURRENT_YEAR = 2026;

    private InvestProfile 프로필(int birthYear, long annualSalary) {
        return InvestProfile.create(1L, birthYear, annualSalary, WorkType.EMPLOYEE, true, CURRENT_YEAR);
    }

    @DisplayName("나이는 올해에서 태어난 해를 뺀 값이다.")
    @Test
    void ageIsYearDifference() {
        assertThat(프로필(1996, 40_000_000).age(CURRENT_YEAR)).isEqualTo(30);
        assertThat(프로필(CURRENT_YEAR, 0).age(CURRENT_YEAR)).isZero();
    }

    @DisplayName("태어난 해는 1900년부터 올해까지다.")
    @ParameterizedTest
    @ValueSource(ints = {1899, 2027})
    void rejectsBirthYearOutOfRange(int birthYear) {
        assertThatThrownBy(() -> 프로필(birthYear, 0))
                .isInstanceOf(BaseException.class)
                .hasFieldOrPropertyWithValue("resultCode", ResultCode.INVEST_PROFILE_INVALID_BIRTH_YEAR);
    }

    @DisplayName("경계의 태어난 해와 연 소득은 받아들인다.")
    @Test
    void acceptsBoundaries() {
        assertThatCode(() -> 프로필(1900, 0)).doesNotThrowAnyException();
        assertThatCode(() -> 프로필(CURRENT_YEAR, 10_000_000_000L)).doesNotThrowAnyException();
    }

    @DisplayName("연 소득은 0원부터 100억원까지다.")
    @ParameterizedTest
    @ValueSource(longs = {-1, 10_000_000_001L})
    void rejectsSalaryOutOfRange(long annualSalary) {
        assertThatThrownBy(() -> 프로필(1996, annualSalary))
                .isInstanceOf(BaseException.class)
                .hasFieldOrPropertyWithValue("resultCode", ResultCode.INVEST_PROFILE_INVALID_SALARY);
    }

    @DisplayName("수정하면 값이 바뀌고, 수정할 때도 같은 규칙을 지킨다.")
    @Test
    void updateChangesStateUnderSameRules() {
        InvestProfile profile = 프로필(1996, 40_000_000);

        profile.update(변경(1990, 55_000_000), CURRENT_YEAR);

        assertThat(profile.getBirthYear()).isEqualTo(1990);
        assertThat(profile.getAnnualSalary()).isEqualTo(55_000_000);
        assertThat(profile.getWorkType()).isEqualTo(WorkType.SME);
        assertThat(profile.isHomeless()).isFalse();
        assertThatThrownBy(() -> profile.update(변경(2027, 0), CURRENT_YEAR))
                .isInstanceOf(BaseException.class);
        assertThatThrownBy(() -> profile.update(변경(1990, -1), CURRENT_YEAR))
                .isInstanceOf(BaseException.class);
        assertThat(profile.getBirthYear()).isEqualTo(1990);
    }

    private static InvestProfileChange 변경(int birthYear, long annualSalary) {
        return InvestProfileChange.builder()
                .birthYear(birthYear)
                .annualSalary(annualSalary)
                .workType(WorkType.SME)
                .homeless(false)
                .build();
    }
}
