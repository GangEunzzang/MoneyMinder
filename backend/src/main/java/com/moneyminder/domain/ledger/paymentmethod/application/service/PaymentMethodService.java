package com.moneyminder.domain.ledger.paymentmethod.application.service;

import com.moneyminder.domain.ledger.paymentmethod.application.port.in.PaymentMethodQuery;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.PaymentMethodUseCase;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServiceCreateReq;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServiceUpdateReq;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.response.PaymentMethodServiceRes;
import com.moneyminder.domain.ledger.paymentmethod.application.port.out.PaymentMethodRepository;
import com.moneyminder.domain.ledger.paymentmethod.domain.PaymentMethod;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class PaymentMethodService implements PaymentMethodUseCase, PaymentMethodQuery {

    private final PaymentMethodRepository paymentMethodRepository;

    @Override
    @Transactional
    public PaymentMethodServiceRes create(PaymentMethodServiceCreateReq request) {
        PaymentMethod created = request.toDomain(nextSortOrder(request.userId()));

        validateAliasFree(created);

        PaymentMethod paymentMethod = paymentMethodRepository.save(created);

        return PaymentMethodServiceRes.fromDomain(paymentMethod);
    }

    @Override
    @Transactional
    public PaymentMethodServiceRes update(PaymentMethodServiceUpdateReq request) {
        PaymentMethod paymentMethod = paymentMethodRepository.getById(request.paymentMethodId());

        paymentMethod.validateOwner(request.userId());
        paymentMethod.update(request.name(), request.kind(), request.color(), request.billingDay());
        paymentMethod.changeCaptureAlias(request.captureAlias());

        validateAliasFree(paymentMethod);

        paymentMethodRepository.save(paymentMethod);

        return PaymentMethodServiceRes.fromDomain(paymentMethod);
    }

    @Override
    @Transactional
    public void delete(Long paymentMethodId, Long userId) {
        PaymentMethod paymentMethod = paymentMethodRepository.getById(paymentMethodId);

        paymentMethod.validateOwner(userId);

        paymentMethodRepository.delete(paymentMethod);
    }

    @Override
    @Transactional(readOnly = true)
    public List<PaymentMethodServiceRes> getByUserId(Long userId) {
        return paymentMethodRepository.findByUserId(userId).stream()
                .map(PaymentMethodServiceRes::fromDomain)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public PaymentMethodServiceRes getById(Long paymentMethodId, Long userId) {
        PaymentMethod paymentMethod = paymentMethodRepository.getById(paymentMethodId);

        paymentMethod.validateOwner(userId);

        return PaymentMethodServiceRes.fromDomain(paymentMethod);
    }

    /**
     * 새 수단은 목록 맨 뒤에 붙는다. 순서를 클라이언트가 정해 보내면 동시 등록 때 값이 겹친다.
     */
    private int nextSortOrder(Long userId) {
        return paymentMethodRepository.findByUserId(userId).stream()
                .mapToInt(PaymentMethod::getSortOrder)
                .max()
                .orElse(-1) + 1;
    }

    @Override
    @Transactional(readOnly = true)
    public boolean isOwnedBy(Long paymentMethodId, Long userId) {
        return paymentMethodRepository.existsByIdAndUserId(paymentMethodId, userId);
    }

    private void validateAliasFree(PaymentMethod paymentMethod) {
        if (!paymentMethod.hasCaptureAlias()) {
            return;
        }

        boolean takenByAnother = paymentMethodRepository
                .findByUserIdAndCaptureAlias(paymentMethod.getUserId(), paymentMethod.getCaptureAlias())
                .filter(found -> !found.getId().equals(paymentMethod.getId()))
                .isPresent();

        if (takenByAnother) {
            throw new BaseException(ResultCode.PAYMENT_METHOD_ALIAS_DUPLICATED);
        }
    }

    @Transactional
    @Override
    public void deleteAllByUser(Long userId) {
        paymentMethodRepository.deleteAllByUserId(userId);
    }
}
