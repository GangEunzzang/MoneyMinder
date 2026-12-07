package com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request;

import com.moneyminder.domain.ledger.accountbook.domain.AccountBookSearchCond;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record AccountBookServiceSearchReq(
        String categoryCode,
        LocalDate startDate,
        LocalDate endDate,
        String memo,
        Long cursorId,
        Boolean needsReview
){

    public AccountBookSearchCond toCond() {
        return AccountBookSearchCond.builder()
                .categoryCode(categoryCode)
                .startDate(startDate)
                .endDate(endDate)
                .memo(memo)
                .cursorId(cursorId)
                .needsReview(needsReview)
                .build();
    }

    public static AccountBookServiceSearchReq from(String categoryCode, LocalDate startDate, LocalDate endDate, String memo, Long cursorId, Boolean needsReview) {
        return AccountBookServiceSearchReq.builder()
                .categoryCode(categoryCode)
                .startDate(startDate)
                .endDate(endDate)
                .memo(memo)
                .cursorId(cursorId)
                .needsReview(needsReview)
                .build();
    }
}
