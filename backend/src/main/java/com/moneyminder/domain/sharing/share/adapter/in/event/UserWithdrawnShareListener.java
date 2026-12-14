package com.moneyminder.domain.sharing.share.adapter.in.event;

import com.moneyminder.domain.account.user.domain.event.UserEvent;
import com.moneyminder.domain.sharing.share.application.port.in.AssetShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.AutoShareRuleUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceWithdrawReq;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserWithdrawnShareListener {

    private final RecordShareUseCase recordShareUseCase;
    private final AutoShareRuleUseCase autoShareRuleUseCase;
    private final AssetShareUseCase assetShareUseCase;

    @EventListener
    public void on(UserEvent.Withdrawn event) {
        ShareServiceWithdrawReq request = withdrawRequestOf(event);

        recordShareUseCase.withdraw(request);
        autoShareRuleUseCase.withdraw(request);
        assetShareUseCase.withdraw(request);
    }

    private static ShareServiceWithdrawReq withdrawRequestOf(UserEvent.Withdrawn event) {
        return ShareServiceWithdrawReq.builder()
                .userId(event.userId())
                .build();
    }
}
