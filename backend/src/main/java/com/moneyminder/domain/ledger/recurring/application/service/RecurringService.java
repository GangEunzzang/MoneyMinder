package com.moneyminder.domain.ledger.recurring.application.service;

import com.moneyminder.domain.ledger.recurring.application.port.in.RecurringQuery;
import com.moneyminder.domain.ledger.recurring.application.port.in.RecurringUseCase;
import com.moneyminder.domain.ledger.recurring.application.port.in.dto.request.RecurringServiceCreateReq;
import com.moneyminder.domain.ledger.recurring.application.port.in.dto.request.RecurringServiceUpdateReq;
import com.moneyminder.domain.ledger.recurring.application.port.in.dto.response.RecurringServiceRes;
import com.moneyminder.domain.ledger.recurring.application.port.out.CategoryReader;
import com.moneyminder.domain.ledger.recurring.application.port.out.ExpenseRecorder;
import com.moneyminder.domain.ledger.recurring.application.port.out.PaymentMethodReader;
import com.moneyminder.domain.ledger.recurring.application.port.out.RecurringRepository;
import com.moneyminder.domain.ledger.recurring.domain.Recurring;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class RecurringService implements RecurringUseCase, RecurringQuery {

    private final RecurringRepository recurringRepository;
    private final CategoryReader categoryReader;
    private final PaymentMethodReader paymentMethodReader;
    private final ExpenseRecorder expenseRecorder;
    private final Clock clock;

    @Override
    @Transactional
    public RecurringServiceRes create(RecurringServiceCreateReq request) {
        validateReferences(request.categoryCode(), request.paymentMethodId(), request.userId());

        Recurring recurring = recurringRepository.save(request.toDomain());

        return RecurringServiceRes.fromDomain(recurring, today());
    }

    @Override
    @Transactional
    public RecurringServiceRes update(RecurringServiceUpdateReq request) {
        Recurring recurring = recurringRepository.getById(request.recurringId());

        recurring.validateOwner(request.userId());
        validateReferences(request.categoryCode(), request.paymentMethodId(), request.userId());
        recurring.update(request.name(), request.amount(), request.cycleDay(), request.categoryCode(),
                request.paymentMethodId(), request.autoRecord(), request.remindBeforeDays());

        recurringRepository.save(recurring);

        return RecurringServiceRes.fromDomain(recurring, today());
    }

    @Override
    @Transactional
    public void delete(Long recurringId, Long userId) {
        Recurring recurring = recurringRepository.getById(recurringId);

        recurring.validateOwner(userId);

        recurringRepository.delete(recurring);
    }

    @Override
    @Transactional(readOnly = true)
    public List<RecurringServiceRes> getByUserId(Long userId) {
        LocalDate today = today();

        return recurringRepository.findByUserId(userId).stream()
                .map(recurring -> RecurringServiceRes.fromDomain(recurring, today))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public RecurringServiceRes getById(Long recurringId, Long userId) {
        Recurring recurring = recurringRepository.getById(recurringId);

        recurring.validateOwner(userId);

        return RecurringServiceRes.fromDomain(recurring, today());
    }

    @Override
    /**
     * 결제일이 지났는데 이번 달에 아직 기록되지 않은 것을 거래로 만든다.
     * 같은 요청이 동시에 들어와도 그 달을 먼저 찍은 쪽만 기록한다. 찍기와 거래 저장은 한 트랜잭션이라 함께 남거나 함께 사라진다.
     */
    @Transactional
    public List<RecurringServiceRes> runAutoRecord(Long userId) {
        LocalDate today = today();
        YearMonth thisMonth = YearMonth.from(today);
        List<Recurring> recorded = new ArrayList<>();

        for (Recurring recurring : recurringRepository.findByUserId(userId)) {
            if (!recurring.shouldAutoRecord(today) || !recurringRepository.claimMonth(recurring.getId(), thisMonth)) {
                continue;
            }

            expenseRecorder.record(
                    recurring.getUserId(),
                    recurring.getCategoryCode(),
                    recurring.getAmount(),
                    recurring.billingDateOf(thisMonth),
                    recurring.getName(),
                    recurring.getPaymentMethodId());

            recurring.markRecorded(thisMonth);
            recorded.add(recurring);
        }

        return recorded.stream()
                .map(recurring -> RecurringServiceRes.fromDomain(recurring, today))
                .toList();
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }

    private void validateReferences(String categoryCode, Long paymentMethodId, Long userId) {
        if (!categoryReader.isUsableBy(categoryCode, userId)) {
            throw new BaseException(ResultCode.CATEGORY_NOT_FOUND);
        }

        if (paymentMethodId != null && !paymentMethodReader.isOwnedBy(paymentMethodId, userId)) {
            throw new BaseException(ResultCode.PAYMENT_METHOD_NOT_FOUND);
        }
    }

    @Transactional
    @Override
    public void deleteAllByUser(Long userId) {
        recurringRepository.deleteAllByUserId(userId);
    }
}
