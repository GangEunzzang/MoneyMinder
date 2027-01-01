package com.moneyminder.domain.ledger.recurring.application.port.in;

import com.moneyminder.domain.ledger.recurring.application.port.in.dto.request.RecurringServiceCreateReq;
import com.moneyminder.domain.ledger.recurring.application.port.in.dto.request.RecurringServicePatchReq;
import com.moneyminder.domain.ledger.recurring.application.port.in.dto.request.RecurringServiceUpdateReq;
import com.moneyminder.domain.ledger.recurring.application.port.in.dto.request.RecurringServiceWithdrawReq;
import com.moneyminder.domain.ledger.recurring.application.port.in.dto.response.RecurringRes;
import java.util.List;

public interface RecurringUseCase {

    RecurringRes create(RecurringServiceCreateReq request);

    RecurringRes update(RecurringServiceUpdateReq request);

    void delete(Long recurringId, Long userId);

    RecurringRes patch(RecurringServicePatchReq request);

    /** includeMissed 가 아니면 이번 달만 본다. */
    List<RecurringRes> runAutoRecord(Long userId, boolean includeMissed);

    void deleteAllByUser(RecurringServiceWithdrawReq request);
}
