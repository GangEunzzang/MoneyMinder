package com.moneyminder.domain.sharing.share.domain;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;
import org.springframework.util.Assert;

@Builder
public record ShareableRecord(
        Long accountId,
        Long userId,
        BigInteger amount,
        LocalDate transactionDate,
        boolean expense,
        boolean needsReview,
        Long paymentMethodId
) {

    public ShareableRecord {
        Assert.notNull(accountId, "accountId must not be null");
        Assert.notNull(userId, "userId must not be null");
        Assert.notNull(transactionDate, "transactionDate must not be null");
    }

    public boolean isRuleShareable() {
        return expense && !needsReview && paymentMethodId != null;
    }

    public void requireReviewed() {
        if (needsReview) {
            throw new BaseException(ResultCode.RECORD_SHARE_NEEDS_REVIEW);
        }
    }
}
