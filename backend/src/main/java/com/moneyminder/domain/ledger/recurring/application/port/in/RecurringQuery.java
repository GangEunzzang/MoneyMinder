package com.moneyminder.domain.ledger.recurring.application.port.in;

import com.moneyminder.domain.ledger.recurring.application.port.in.dto.response.RecurringRes;
import java.util.List;

public interface RecurringQuery {

    List<RecurringRes> getByUserId(Long userId);

    RecurringRes getById(Long recurringId, Long userId);
}
