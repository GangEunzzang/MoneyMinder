package com.moneyminder.domain.sharing.share.adapter.in.event;

import com.moneyminder.domain.ledger.accountbook.domain.event.AccountBookEvent;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceDateReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceDeletedReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceRuleReq;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * 리스너가 연 트랜잭션에 서비스가 합류하므로 격리 수준은 여기서 정해야 듣는다.
 */
@RequiredArgsConstructor
@Component
public class AccountBookShareListener {

    private final RecordShareUseCase recordShareUseCase;

    @Transactional(propagation = Propagation.REQUIRES_NEW, isolation = Isolation.READ_COMMITTED)
    @ApplicationModuleListener
    public void on(AccountBookEvent.Recorded event) {
        recordShareUseCase.shareByRule(ruleRequestOf(event));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW, isolation = Isolation.READ_COMMITTED)
    @ApplicationModuleListener
    public void on(AccountBookEvent.Reviewed event) {
        recordShareUseCase.shareByRule(ruleRequestOf(event));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW, isolation = Isolation.READ_COMMITTED)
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
                .paymentMethodId(event.paymentMethodId())
                .build();
    }

    private static RecordShareServiceRuleReq ruleRequestOf(AccountBookEvent.Reviewed event) {
        return RecordShareServiceRuleReq.builder()
                .accountId(event.accountId())
                .paymentMethodId(event.paymentMethodId())
                .build();
    }

    private static RecordShareServiceDateReq dateRequestOf(AccountBookEvent.Updated event) {
        return RecordShareServiceDateReq.builder()
                .accountId(event.accountId())
                .build();
    }

    private static RecordShareServiceDeletedReq deletedRequestOf(AccountBookEvent.Deleted event) {
        return RecordShareServiceDeletedReq.builder()
                .accountId(event.accountId())
                .build();
    }
}
