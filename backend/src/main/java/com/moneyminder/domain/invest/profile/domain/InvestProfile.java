package com.moneyminder.domain.invest.profile.domain;

import com.moneyminder.domain.invest.profile.domain.type.WorkType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class InvestProfile {

    private static final int MIN_BIRTH_YEAR = 1900;
    private static final long MAX_ANNUAL_SALARY = 10_000_000_000L;

    private final Long id;
    private final Long userId;
    private int birthYear;
    private long annualSalary;
    private WorkType workType;
    private boolean homeless;

    @Builder
    private InvestProfile(Long id, Long userId, int birthYear, long annualSalary, WorkType workType,
            boolean homeless) {
        Assert.notNull(userId, "userId must not be null");
        Assert.notNull(workType, "workType must not be null");

        this.id = id;
        this.userId = userId;
        this.birthYear = birthYear;
        this.annualSalary = annualSalary;
        this.workType = workType;
        this.homeless = homeless;
    }

    public static InvestProfile create(Long userId, int birthYear, long annualSalary, WorkType workType,
            boolean homeless, int currentYear) {
        return InvestProfile.builder()
                .userId(userId)
                .birthYear(validateBirthYear(birthYear, currentYear))
                .annualSalary(validateAnnualSalary(annualSalary))
                .workType(workType)
                .homeless(homeless)
                .build();
    }

    /** 저장한 것이 없으면 채워 넣을 옛 값이 없다. 네 칸을 다 보낸 때만 새로 만든다. */
    public static InvestProfile createFrom(Long userId, InvestProfilePatch patch, int currentYear) {
        if (!patch.isComplete()) {
            throw new BaseException(ResultCode.INVEST_PROFILE_NOT_FOUND);
        }

        return create(userId, patch.birthYear(), patch.annualSalary(), patch.workType(), patch.homeless(),
                currentYear);
    }

    public void update(InvestProfileChange change, int currentYear) {
        Assert.notNull(change.workType(), "workType must not be null");

        this.birthYear = validateBirthYear(change.birthYear(), currentYear);
        this.annualSalary = validateAnnualSalary(change.annualSalary());
        this.workType = change.workType();
        this.homeless = change.homeless();
    }

    public void patch(InvestProfilePatch patch, int currentYear) {
        update(InvestProfileChange.builder()
                .birthYear(patch.birthYear() != null ? patch.birthYear() : birthYear)
                .annualSalary(patch.annualSalary() != null ? patch.annualSalary() : annualSalary)
                .workType(patch.workType() != null ? patch.workType() : workType)
                .homeless(patch.homeless() != null ? patch.homeless() : homeless)
                .build(), currentYear);
    }

    public int age(int currentYear) {
        return currentYear - birthYear;
    }

    private static int validateBirthYear(int birthYear, int currentYear) {
        if (birthYear < MIN_BIRTH_YEAR || birthYear > currentYear) {
            throw new BaseException(ResultCode.INVEST_PROFILE_INVALID_BIRTH_YEAR);
        }

        return birthYear;
    }

    private static long validateAnnualSalary(long annualSalary) {
        if (annualSalary < 0 || annualSalary > MAX_ANNUAL_SALARY) {
            throw new BaseException(ResultCode.INVEST_PROFILE_INVALID_SALARY);
        }

        return annualSalary;
    }
}
