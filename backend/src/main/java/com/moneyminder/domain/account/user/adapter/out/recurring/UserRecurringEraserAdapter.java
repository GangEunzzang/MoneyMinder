package com.moneyminder.domain.account.user.adapter.out.recurring;

import com.moneyminder.domain.ledger.recurring.application.port.in.RecurringUseCase;
import com.moneyminder.domain.account.user.application.port.out.OwnedDataEraser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserRecurringEraserAdapter implements OwnedDataEraser {

    private final RecurringUseCase recurringUseCase;

    @Override
    public void eraseAllOf(Long userId) {
        recurringUseCase.deleteAllByUser(userId);
    }
}
