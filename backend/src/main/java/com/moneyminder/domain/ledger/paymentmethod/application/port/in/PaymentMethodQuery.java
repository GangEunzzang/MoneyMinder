package com.moneyminder.domain.ledger.paymentmethod.application.port.in;

import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.response.PaymentMethodServiceRes;
import java.util.List;

public interface PaymentMethodQuery {

    List<PaymentMethodServiceRes> getByUserId(Long userId);

    PaymentMethodServiceRes getById(Long paymentMethodId, Long userId);

    boolean isOwnedBy(Long paymentMethodId, Long userId);
}
