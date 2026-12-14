package com.moneyminder.domain.sharing.share.adapter.in.event;

import com.moneyminder.domain.ledger.accountbook.domain.event.AccountBookEvent;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceDateReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceDeletedReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceRuleReq;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class AccountBookShareListener {

    private final RecordShareUseCase recordShareUseCase;

    @ApplicationModuleListener
    public void on(AccountBookEvent.Recorded event) {
        recordShareUseCase.shareByRule(ruleRequestOf(event));
    }

    @ApplicationModuleListener
    public void on(AccountBookEvent.Reviewed event) {
        recordShareUseCase.shareByRule(ruleRequestOf(event));
    }

    @ApplicationModuleListener
    public void on(AccountBookEvent.Updated event) {
        recordShareUseCase.changeDate(dateRequestOf(event));
    }

    @ApplicationModuleListener
    public void on(AccountBookEvent.Deleted event) {
        recordShareUseCase.deleteOf(deletedRequestOf(event));
    }

    private static RecordShareServiceRuleReq ruleRequestOf(AccountBookEvent.Recorded event) {
        return RecordShareServiceRuleReq.builder()
                .accountId(event.accountId())
                .userId(event.userId())
                .paymentMethodId(event.paymentMethodId())
                .needsReview(event.needsReview())
                .build();
    }

    private static RecordShareServiceRuleReq ruleRequestOf(AccountBookEvent.Reviewed event) {
        return RecordShareServiceRuleReq.builder()
                .accountId(event.accountId())
                .userId(event.userId())
                .paymentMethodId(event.paymentMethodId())
                .needsReview(false)
                .build();
    }

    private static RecordShareServiceDateReq dateRequestOf(AccountBookEvent.Updated event) {
        return RecordShareServiceDateReq.builder()
                .accountId(event.accountId())
                .transactionDate(event.transactionDate())
                .build();
    }

    private static RecordShareServiceDeletedReq deletedRequestOf(AccountBookEvent.Deleted event) {
        return RecordShareServiceDeletedReq.builder()
                .accountId(event.accountId())
                .build();
    }
}
