package com.moneyminder.domain.sharing.share.adapter.in.event;

import com.moneyminder.domain.ledger.paymentmethod.domain.event.PaymentMethodEvent;
import com.moneyminder.domain.sharing.share.application.port.in.AutoShareRuleUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceDeletedReq;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class PaymentMethodShareListener {

    private final AutoShareRuleUseCase autoShareRuleUseCase;

    @ApplicationModuleListener
    public void on(PaymentMethodEvent.Deleted event) {
        autoShareRuleUseCase.deleteOf(deletedRequestOf(event));
    }

    private static AutoShareRuleServiceDeletedReq deletedRequestOf(PaymentMethodEvent.Deleted event) {
        return AutoShareRuleServiceDeletedReq.builder()
                .paymentMethodId(event.paymentMethodId())
                .build();
    }
}
