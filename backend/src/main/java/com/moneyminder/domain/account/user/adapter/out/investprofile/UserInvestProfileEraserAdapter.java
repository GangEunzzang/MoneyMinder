package com.moneyminder.domain.account.user.adapter.out.investprofile;

import com.moneyminder.domain.invest.profile.application.port.in.InvestProfileUseCase;
import com.moneyminder.domain.account.user.application.port.out.OwnedDataEraser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserInvestProfileEraserAdapter implements OwnedDataEraser {

    private final InvestProfileUseCase investProfileUseCase;

    @Override
    public void eraseAllOf(Long userId) {
        investProfileUseCase.deleteAllByUser(userId);
    }
}
