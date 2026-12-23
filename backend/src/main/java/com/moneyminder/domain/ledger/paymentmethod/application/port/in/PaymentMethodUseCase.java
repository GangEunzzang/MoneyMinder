package com.moneyminder.domain.ledger.paymentmethod.application.port.in;

import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServiceCreateReq;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServicePatchReq;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServiceUpdateReq;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServiceWithdrawReq;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.response.PaymentMethodRes;

public interface PaymentMethodUseCase {

    PaymentMethodRes create(PaymentMethodServiceCreateReq request);

    PaymentMethodRes update(PaymentMethodServiceUpdateReq request);

    PaymentMethodRes patch(PaymentMethodServicePatchReq request);

    void delete(Long paymentMethodId, Long userId);

    void deleteAllByUser(PaymentMethodServiceWithdrawReq request);
}
