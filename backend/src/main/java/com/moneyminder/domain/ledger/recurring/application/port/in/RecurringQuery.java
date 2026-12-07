package com.moneyminder.domain.ledger.recurring.application.port.in;

import com.moneyminder.domain.ledger.recurring.application.port.in.dto.response.RecurringServiceRes;
import java.util.List;

public interface RecurringQuery {

    List<RecurringServiceRes> getByUserId(Long userId);

    RecurringServiceRes getById(Long recurringId, Long userId);
}
