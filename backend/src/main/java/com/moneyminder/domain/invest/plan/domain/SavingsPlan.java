package com.moneyminder.domain.invest.plan.domain;

import com.moneyminder.domain.invest.plan.domain.type.PortfolioType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.List;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class SavingsPlan {

    private static final int MIN_EMERGENCY_MONTHS = 1;
    private static final int MAX_EMERGENCY_MONTHS = 12;
    private static final int DEFAULT_EMERGENCY_MONTHS = 3;
    private static final long MAX_PENSION_PAID = 18_000_000L;
    private static final int MAX_ALLOCATIONS = 20;

    private final Long id;
    private final Long userId;
    private int emergencyMonths;
    private long emergencySaved;
    private PortfolioType portfolioType;
    private long pensionPaid;
    private int pensionYear;
    private List<SavingsAllocation> allocations;

    @Builder
    private SavingsPlan(Long id, Long userId, int emergencyMonths, long emergencySaved, PortfolioType portfolioType,
            long pensionPaid, int pensionYear, List<SavingsAllocation> allocations) {
        Assert.notNull(userId, "userId must not be null");

        this.id = id;
        this.userId = userId;
        replace(SavingsPlanChange.builder()
                .emergencyMonths(emergencyMonths)
                .emergencySaved(emergencySaved)
                .portfolioType(portfolioType)
                .pensionPaid(pensionPaid)
                .pensionYear(pensionYear)
                .allocations(allocations)
                .build());
    }

    public static SavingsPlan defaultOf(Long userId, int currentYear) {
        return SavingsPlan.builder()
                .userId(userId)
                .emergencyMonths(DEFAULT_EMERGENCY_MONTHS)
                .emergencySaved(0)
                .portfolioType(PortfolioType.BALANCED)
                .pensionPaid(0)
                .pensionYear(currentYear)
                .allocations(List.of())
                .build();
    }

    private void replace(SavingsPlanChange change) {
        Assert.notNull(change.portfolioType(), "portfolioType must not be null");
        Assert.notNull(change.allocations(), "allocations must not be null");

        this.emergencyMonths = validateEmergencyMonths(change.emergencyMonths());
        this.emergencySaved = validateEmergencySaved(change.emergencySaved());
        this.portfolioType = change.portfolioType();
        this.pensionPaid = validatePensionPaid(change.pensionPaid());
        this.pensionYear = change.pensionYear();
        this.allocations = validateAllocations(change.allocations());
    }

    /** 지난해에 넣은 돈은 올해 적어 둔 돈을 덮지 않는다. 시계가 앞선 기기의 연도는 올해로 당긴다. */
    public void patch(SavingsPlanPatch patch, int currentYear) {
        rollOverTo(currentYear);

        int year = Math.min(patch.pensionYear() != null ? patch.pensionYear() : pensionYear, currentYear);
        boolean paid = patch.pensionPaid() != null && year >= pensionYear;

        replace(SavingsPlanChange.builder()
                .emergencyMonths(patch.emergencyMonths() != null ? patch.emergencyMonths() : emergencyMonths)
                .emergencySaved(patch.emergencySaved() != null ? patch.emergencySaved() : emergencySaved)
                .portfolioType(patch.portfolioType() != null ? patch.portfolioType() : portfolioType)
                .pensionPaid(paid ? patch.pensionPaid() : pensionPaid)
                .pensionYear(paid ? year : pensionYear)
                .allocations(patch.allocations() != null ? patch.allocations() : allocations)
                .build());
    }

    /** 연금 세액공제 한도는 해마다 새로 센다. 지난해에 넣은 돈을 올해 것으로 보여 주면 한도가 찬 것처럼 보인다. */
    public void rollOverTo(int currentYear) {
        if (pensionYear < currentYear) {
            this.pensionPaid = 0;
        }

        this.pensionYear = currentYear;
    }

    private static int validateEmergencyMonths(int emergencyMonths) {
        if (emergencyMonths < MIN_EMERGENCY_MONTHS || emergencyMonths > MAX_EMERGENCY_MONTHS) {
            throw new BaseException(ResultCode.SAVINGS_PLAN_INVALID_EMERGENCY_MONTHS);
        }

        return emergencyMonths;
    }

    private static long validateEmergencySaved(long emergencySaved) {
        if (emergencySaved < 0) {
            throw new BaseException(ResultCode.SAVINGS_PLAN_INVALID_EMERGENCY_SAVED);
        }

        return emergencySaved;
    }

    private static long validatePensionPaid(long pensionPaid) {
        if (pensionPaid < 0 || pensionPaid > MAX_PENSION_PAID) {
            throw new BaseException(ResultCode.SAVINGS_PLAN_INVALID_PENSION_PAID);
        }

        return pensionPaid;
    }

    private static List<SavingsAllocation> validateAllocations(List<SavingsAllocation> allocations) {
        if (allocations.size() > MAX_ALLOCATIONS) {
            throw new BaseException(ResultCode.SAVINGS_PLAN_TOO_MANY_ALLOCATIONS);
        }

        long distinctProducts = allocations.stream().map(SavingsAllocation::productCode).distinct().count();

        if (distinctProducts != allocations.size()) {
            throw new BaseException(ResultCode.SAVINGS_PLAN_DUPLICATED_PRODUCT);
        }

        return List.copyOf(allocations);
    }
}
