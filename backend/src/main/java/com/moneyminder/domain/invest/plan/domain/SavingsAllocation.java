package com.moneyminder.domain.invest.plan.domain;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.Set;
import org.apache.commons.lang3.StringUtils;

public record SavingsAllocation(
        String productCode,
        String label,
        long amount
) {

    private static final int MAX_TEXT_LENGTH = 40;
    // 앱의 배분 화면에 처음부터 있는 줄. 상품 목록에는 없다.
    private static final Set<String> BASIC_CODES = Set.of("emergency", "saving", "invest");

    public SavingsAllocation {
        if (isInvalidText(productCode) || isInvalidText(label) || amount < 0) {
            throw new BaseException(ResultCode.SAVINGS_PLAN_INVALID_ALLOCATION);
        }
    }

    public boolean isBasic() {
        return BASIC_CODES.contains(productCode);
    }

    private static boolean isInvalidText(String text) {
        return StringUtils.isBlank(text) || text.length() > MAX_TEXT_LENGTH;
    }
}
