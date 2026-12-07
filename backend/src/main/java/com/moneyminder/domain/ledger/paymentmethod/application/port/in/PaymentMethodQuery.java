package com.moneyminder.domain.ledger.paymentmethod.application.port.in;

import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.response.PaymentMethodRes;
import java.util.List;

public interface PaymentMethodQuery {

    List<PaymentMethodRes> getByUserId(Long userId);

    PaymentMethodRes getById(Long paymentMethodId, Long userId);

    boolean isOwnedBy(Long paymentMethodId, Long userId);
}
