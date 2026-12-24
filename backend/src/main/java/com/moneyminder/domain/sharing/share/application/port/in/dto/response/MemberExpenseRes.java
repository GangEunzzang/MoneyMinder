package com.moneyminder.domain.sharing.share.application.port.in.dto.response;

import com.moneyminder.domain.sharing.share.domain.SharedRecordView;
import java.math.BigInteger;
import java.util.List;

public record MemberExpenseRes(
        int count,
        BigInteger total
) {

    public static MemberExpenseRes from(List<SharedRecordView> expenses) {
        return new MemberExpenseRes(expenses.size(), expenses.stream()
                .map(SharedRecordView::amount)
                .reduce(BigInteger.ZERO, BigInteger::add));
    }
}
