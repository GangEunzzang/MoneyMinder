package com.moneyminder.domain.ledger.recurring.application.port.in;

import com.moneyminder.domain.ledger.recurring.application.port.in.dto.request.RecurringServiceCreateReq;
import com.moneyminder.domain.ledger.recurring.application.port.in.dto.request.RecurringServiceUpdateReq;
import com.moneyminder.domain.ledger.recurring.application.port.in.dto.response.RecurringServiceRes;
import java.util.List;

public interface RecurringUseCase {

    RecurringServiceRes create(RecurringServiceCreateReq request);

    RecurringServiceRes update(RecurringServiceUpdateReq request);

    void delete(Long recurringId, Long userId);

    List<RecurringServiceRes> runAutoRecord(Long userId);

    void deleteAllByUser(Long userId);
}
