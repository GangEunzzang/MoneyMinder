package com.moneyminder.domain.paymentmethod.application.port.in;

import com.moneyminder.domain.paymentmethod.application.port.in.dto.response.PaymentMethodServiceRes;
import java.util.List;

public interface PaymentMethodQuery {

    List<PaymentMethodServiceRes> getByUserEmail(String email);

    PaymentMethodServiceRes getById(Long paymentMethodId, String email);
}
