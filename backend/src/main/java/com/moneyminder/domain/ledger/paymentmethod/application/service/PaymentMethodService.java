package com.moneyminder.domain.ledger.paymentmethod.application.service;

import com.moneyminder.domain.ledger.paymentmethod.application.port.in.PaymentMethodQuery;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.PaymentMethodUseCase;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServiceCreateReq;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServicePatchReq;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServiceUpdateReq;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServiceWithdrawReq;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.response.PaymentMethodRes;
import com.moneyminder.domain.ledger.paymentmethod.application.port.out.PaymentMethodRepository;
import com.moneyminder.domain.ledger.paymentmethod.domain.PaymentMethod;
import com.moneyminder.domain.ledger.paymentmethod.domain.event.PaymentMethodEvent;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Slf4j
@RequiredArgsConstructor
@Service
public class PaymentMethodService implements PaymentMethodUseCase, PaymentMethodQuery {

    private final PaymentMethodRepository paymentMethodRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Override
    @Transactional
    public PaymentMethodRes create(PaymentMethodServiceCreateReq request) {
        Optional<PaymentMethod> already = findCreated(request.userId(), request.clientKey());
        if (already.isPresent()) {
            return PaymentMethodRes.from(already.get());
        }

        PaymentMethod created = request.toDomain(nextSortOrder(request.userId()));

        validateAliasFree(created);

        PaymentMethod paymentMethod = paymentMethodRepository.save(created);

        return PaymentMethodRes.from(paymentMethod);
    }

    @Override
    @Transactional
    public PaymentMethodRes update(PaymentMethodServiceUpdateReq request) {
        PaymentMethod paymentMethod = paymentMethodRepository.getById(request.paymentMethodId());

        paymentMethod.validateOwner(request.userId());

        return applyUpdate(paymentMethod, request);
    }

    @Override
    @Transactional
    public PaymentMethodRes patch(PaymentMethodServicePatchReq request) {
        PaymentMethod paymentMethod = paymentMethodRepository.getById(request.paymentMethodId());

        paymentMethod.validateOwner(request.userId());

        return applyUpdate(paymentMethod, request.fillFrom(paymentMethod));
    }

    private PaymentMethodRes applyUpdate(PaymentMethod paymentMethod, PaymentMethodServiceUpdateReq request) {
        paymentMethod.update(request.toChange());
        paymentMethod.changeCaptureAlias(request.captureAlias());

        validateAliasFree(paymentMethod);

        paymentMethodRepository.save(paymentMethod);

        return PaymentMethodRes.from(paymentMethod);
    }

    @Override
    @Transactional
    public void delete(Long paymentMethodId, Long userId) {
        PaymentMethod paymentMethod = paymentMethodRepository.getById(paymentMethodId);

        paymentMethod.validateOwner(userId);

        paymentMethodRepository.delete(paymentMethod);
        eventPublisher.publishEvent(PaymentMethodEvent.Deleted.from(paymentMethod));
    }

    @Override
    @Transactional(readOnly = true)
    public List<PaymentMethodRes> getByUserId(Long userId) {
        return paymentMethodRepository.findByUserId(userId).stream()
                .map(PaymentMethodRes::from)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public PaymentMethodRes getById(Long paymentMethodId, Long userId) {
        PaymentMethod paymentMethod = paymentMethodRepository.getById(paymentMethodId);

        paymentMethod.validateOwner(userId);

        return PaymentMethodRes.from(paymentMethod);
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

    /** 답을 못 받은 기기가 같은 키로 다시 올린다. 그사이 지운 것은 되살리지 않는다. */
    private Optional<PaymentMethod> findCreated(Long userId, String clientKey) {
        if (!StringUtils.hasText(clientKey)) {
            return Optional.empty();
        }

        if (paymentMethodRepository.existsDeletedByUserIdAndClientKey(userId, clientKey)) {
            throw new BaseException(ResultCode.CLIENT_KEY_DELETED);
        }

        return paymentMethodRepository.findByUserIdAndClientKey(userId, clientKey);
    }

    @Transactional
    @Override
    public void deleteAllByUser(PaymentMethodServiceWithdrawReq request) {
        paymentMethodRepository.deleteAllByUserId(request.userId());
    }
}
