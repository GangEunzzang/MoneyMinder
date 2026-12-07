package com.moneyminder.domain.ledger.paymentmethod.adapter.in.web;

import com.moneyminder.domain.ledger.paymentmethod.adapter.in.web.dto.PaymentMethodCreateReq;
import com.moneyminder.domain.ledger.paymentmethod.adapter.in.web.dto.PaymentMethodUpdateReq;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.PaymentMethodQuery;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.PaymentMethodUseCase;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.response.PaymentMethodServiceRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RequiredArgsConstructor
@RequestMapping("/api/v1/payment-methods")
@RestController
public class PaymentMethodController {

    private final PaymentMethodUseCase paymentMethodUseCase;
    private final PaymentMethodQuery paymentMethodQuery;

    @PostMapping
    public DataResponse<PaymentMethodServiceRes> create(@CurrentUserId Long userId,
            @Valid @RequestBody PaymentMethodCreateReq request) {
        return DataResponse.of(paymentMethodUseCase.create(request.toService(userId)));
    }

    @PutMapping("/{paymentMethodId}")
    public DataResponse<PaymentMethodServiceRes> update(@CurrentUserId Long userId,
            @PathVariable Long paymentMethodId, @Valid @RequestBody PaymentMethodUpdateReq request) {
        return DataResponse.of(paymentMethodUseCase.update(request.toService(paymentMethodId, userId)));
    }

    @DeleteMapping("/{paymentMethodId}")
    public DataResponse<Void> delete(@CurrentUserId Long userId, @PathVariable Long paymentMethodId) {
        paymentMethodUseCase.delete(paymentMethodId, userId);

        return DataResponse.empty();
    }

    @GetMapping("/{paymentMethodId}")
    public DataResponse<PaymentMethodServiceRes> getById(@CurrentUserId Long userId,
            @PathVariable Long paymentMethodId) {
        return DataResponse.of(paymentMethodQuery.getById(paymentMethodId, userId));
    }

    @GetMapping
    public DataResponse<List<PaymentMethodServiceRes>> getMine(@CurrentUserId Long userId) {
        return DataResponse.of(paymentMethodQuery.getByUserId(userId));
    }
}
