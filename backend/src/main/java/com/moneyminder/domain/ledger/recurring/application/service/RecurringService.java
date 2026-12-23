package com.moneyminder.domain.ledger.recurring.application.service;

import com.moneyminder.domain.ledger.recurring.application.port.in.RecurringQuery;
import com.moneyminder.domain.ledger.recurring.application.port.in.RecurringUseCase;
import com.moneyminder.domain.ledger.recurring.application.port.in.dto.request.RecurringServiceCreateReq;
import com.moneyminder.domain.ledger.recurring.application.port.in.dto.request.RecurringServicePatchReq;
import com.moneyminder.domain.ledger.recurring.application.port.in.dto.request.RecurringServiceUpdateReq;
import com.moneyminder.domain.ledger.recurring.application.port.in.dto.request.RecurringServiceWithdrawReq;
import com.moneyminder.domain.ledger.recurring.application.port.in.dto.response.RecurringRes;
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
    public RecurringRes create(RecurringServiceCreateReq request) {
        validateCategory(request.categoryCode(), request.userId());

        Recurring recurring = recurringRepository.save(keepOwnedPaymentMethod(request).toDomain(thisMonth()));

        return RecurringRes.from(recurring, today());
    }

    @Override
    @Transactional
    public RecurringRes update(RecurringServiceUpdateReq request) {
        Recurring recurring = recurringRepository.getById(request.recurringId());

        recurring.validateOwner(request.userId());
        applyUpdate(recurring, request, null);

        recurringRepository.save(recurring);

        return RecurringRes.from(recurring, today());
    }

    @Override
    @Transactional
    public RecurringRes patch(RecurringServicePatchReq request) {
        Recurring recurring = recurringRepository.getById(request.recurringId());

        recurring.validateOwner(request.userId());
        applyUpdate(recurring, request.fillFrom(recurring), request.recordFrom());
        recurring.acceptRecordedMonth(request.lastRecordedMonth(), thisMonth());

        recurringRepository.save(recurring);

        return RecurringRes.from(recurring, today());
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
    public List<RecurringRes> getByUserId(Long userId) {
        LocalDate today = today();

        return recurringRepository.findByUserId(userId).stream()
                .map(recurring -> RecurringRes.from(recurring, today))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public RecurringRes getById(Long recurringId, Long userId) {
        Recurring recurring = recurringRepository.getById(recurringId);

        recurring.validateOwner(userId);

        return RecurringRes.from(recurring, today());
    }

    /**
     * 결제일이 지났는데 아직 기록되지 않은 것을 거래로 만든다. 옛 앱은 지난달 것을 스스로 올리므로 이번 달만 맡긴다.
     * 같은 요청이 동시에 들어와도 그 달을 먼저 찍은 쪽만 기록한다. 찍기와 거래 저장은 한 트랜잭션이라 함께 남거나 함께 사라진다.
     */
    @Override
    @Transactional
    public List<RecurringRes> runAutoRecord(Long userId, boolean includeMissed) {
        LocalDate today = today();
        List<Recurring> recorded = new ArrayList<>();

        for (Recurring recurring : recurringRepository.findByUserId(userId)) {
            if (recordMonths(recurring, monthsToRecord(recurring, today, includeMissed))) {
                recorded.add(recurring);
            }
        }

        return recorded.stream()
                .map(recurring -> RecurringRes.from(recurring, today))
                .toList();
    }

    private List<YearMonth> monthsToRecord(Recurring recurring, LocalDate today, boolean includeMissed) {
        if (includeMissed) {
            return recurring.unrecordedMonths(today);
        }

        return recurring.shouldAutoRecord(today) ? List.of(YearMonth.from(today)) : List.of();
    }

    private boolean recordMonths(Recurring recurring, List<YearMonth> months) {
        boolean recorded = false;

        for (YearMonth month : months) {
            if (!recurringRepository.claimMonth(recurring.getId(), month)) {
                continue;
            }

            expenseRecorder.record(recurring, month);
            recurring.markRecorded(month);
            recorded = true;
        }

        return recorded;
    }

    private void applyUpdate(Recurring recurring, RecurringServiceUpdateReq request, YearMonth recordFrom) {
        boolean turnedOn = !recurring.isAutoRecord() && request.autoRecord();

        validateChangedCategory(request.categoryCode(), recurring.getCategoryCode(), request.userId());
        recurring.update(keepOwnedPaymentMethod(request, recurring).toChange());

        if (turnedOn) {
            recurring.startRecording(recordFrom, thisMonth());
        }
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }

    private YearMonth thisMonth() {
        return YearMonth.from(today());
    }

    /** 기기에 다른 계정의 결제수단 번호가 남아 있을 수 있다. 거절하면 기록이 영영 올라오지 못한다. */
    private RecurringServiceCreateReq keepOwnedPaymentMethod(RecurringServiceCreateReq request) {
        if (request.paymentMethodId() == null
                || paymentMethodReader.isOwnedBy(request.paymentMethodId(), request.userId())) {
            return request;
        }

        return request.withPaymentMethodId(null);
    }

    /** 지운 결제수단으로 낸 기록도 고칠 수 있다. 원래 달려 있던 번호면 그대로 둔다. */
    private RecurringServiceUpdateReq keepOwnedPaymentMethod(RecurringServiceUpdateReq request, Recurring recurring) {
        if (request.paymentMethodId() == null
                || request.paymentMethodId().equals(recurring.getPaymentMethodId())
                || paymentMethodReader.isOwnedBy(request.paymentMethodId(), request.userId())) {
            return request;
        }

        return request.withPaymentMethodId(null);
    }

    /** 다른 기기에서 지운 카테고리의 고정지출도 고칠 수 있다. 바꿔 달 때만 쓸 수 있는지 본다. */
    private void validateChangedCategory(String categoryCode, String currentCode, Long userId) {
        if (!categoryCode.equals(currentCode)) {
            validateCategory(categoryCode, userId);
        }
    }

    private void validateCategory(String categoryCode, Long userId) {
        if (!categoryReader.isUsableBy(categoryCode, userId)) {
            throw new BaseException(ResultCode.CATEGORY_NOT_FOUND);
        }
    }

    @Transactional
    @Override
    public void deleteAllByUser(RecurringServiceWithdrawReq request) {
        recurringRepository.deleteAllByUserId(request.userId());
    }
}
