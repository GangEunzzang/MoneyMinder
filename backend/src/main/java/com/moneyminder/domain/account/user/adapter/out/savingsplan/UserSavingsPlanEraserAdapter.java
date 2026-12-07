package com.moneyminder.domain.account.user.adapter.out.savingsplan;

import com.moneyminder.domain.invest.plan.application.port.in.SavingsPlanUseCase;
import com.moneyminder.domain.account.user.application.port.out.OwnedDataEraser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserSavingsPlanEraserAdapter implements OwnedDataEraser {

    private final SavingsPlanUseCase savingsPlanUseCase;

    @Override
    public void eraseAllOf(Long userId) {
        savingsPlanUseCase.deleteAllByUser(userId);
    }
}
