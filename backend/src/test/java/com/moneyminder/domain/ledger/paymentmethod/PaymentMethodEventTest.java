package com.moneyminder.domain.ledger.paymentmethod;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.ledger.paymentmethod.application.port.in.PaymentMethodUseCase;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServiceCreateReq;
import com.moneyminder.domain.ledger.paymentmethod.domain.event.PaymentMethodEvent;
import com.moneyminder.domain.ledger.paymentmethod.domain.type.PaymentKind;
import com.moneyminder.global.exception.BaseException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;

@RecordApplicationEvents
@SpringBootTest
class PaymentMethodEventTest {

    private static final Long USER_ID = 601L;
    private static final Long OTHER_ID = 602L;

    @Autowired
    private PaymentMethodUseCase paymentMethodUseCase;

    @Autowired
    private ApplicationEvents events;

    @DisplayName("결제수단을 지우면 삭제 이벤트가 나간다.")
    @Test
    void whenDelete_thenDeleted() {
        Long paymentMethodId = 등록("지울카드");

        paymentMethodUseCase.delete(paymentMethodId, USER_ID);

        assertThat(events.stream(PaymentMethodEvent.Deleted.class))
                .containsExactly(new PaymentMethodEvent.Deleted(paymentMethodId, USER_ID));
    }

    @DisplayName("남의 결제수단을 지우려다 거부되면 이벤트를 내지 않는다.")
    @Test
    void whenDeleteOthers_thenNoEvent() {
        Long paymentMethodId = 등록("남길카드");

        assertThatThrownBy(() -> paymentMethodUseCase.delete(paymentMethodId, OTHER_ID))
                .isInstanceOf(BaseException.class);

        assertThat(events.stream(PaymentMethodEvent.Deleted.class)).isEmpty();
    }

    private Long 등록(String name) {
        return paymentMethodUseCase.create(PaymentMethodServiceCreateReq.builder()
                .userId(USER_ID)
                .name(name)
                .kind(PaymentKind.CARD)
                .build()).paymentMethodId();
    }
}
