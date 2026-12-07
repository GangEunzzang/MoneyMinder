package com.moneyminder.domain.account.user.adapter.out.accountbook;

import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookUseCase;
import com.moneyminder.domain.account.user.application.port.out.OwnedDataEraser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserAccountBookEraserAdapter implements OwnedDataEraser {

    private final AccountBookUseCase accountBookUseCase;

    @Override
    public void eraseAllOf(Long userId) {
        accountBookUseCase.deleteAllByUser(userId);
    }
}
