package com.moneyminder.domain.invest.plan.domain;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import org.apache.commons.lang3.StringUtils;

public record SavingsAllocation(
        String productCode,
        String label,
        long amount
) {

    private static final int MAX_TEXT_LENGTH = 40;
    private static final String EMERGENCY_CODE = "emergency";

    public SavingsAllocation {
        if (isInvalidText(productCode) || isInvalidText(label) || amount < 0) {
            throw new BaseException(ResultCode.SAVINGS_PLAN_INVALID_ALLOCATION);
        }
    }

    public boolean isEmergency() {
        return EMERGENCY_CODE.equals(productCode);
    }

    private static boolean isInvalidText(String text) {
        return StringUtils.isBlank(text) || text.length() > MAX_TEXT_LENGTH;
    }
}
