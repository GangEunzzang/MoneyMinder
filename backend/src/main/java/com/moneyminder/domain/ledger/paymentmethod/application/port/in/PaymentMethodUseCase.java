package com.moneyminder.domain.ledger.paymentmethod.application.port.in;

import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServiceCreateReq;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServiceUpdateReq;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.response.PaymentMethodServiceRes;

public interface PaymentMethodUseCase {

    PaymentMethodServiceRes create(PaymentMethodServiceCreateReq request);

    PaymentMethodServiceRes update(PaymentMethodServiceUpdateReq request);

    void delete(Long paymentMethodId, Long userId);

    void deleteAllByUser(Long userId);
}
