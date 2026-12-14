package com.moneyminder.domain.ledger.asset.adapter.in.event;

import com.moneyminder.domain.account.user.domain.event.UserEvent;
import com.moneyminder.domain.ledger.asset.application.port.in.AssetUseCase;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.request.AssetServiceWithdrawReq;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserWithdrawnAssetListener {

    private final AssetUseCase assetUseCase;

    @EventListener
    public void on(UserEvent.Withdrawn event) {
        assetUseCase.deleteAllByUser(AssetServiceWithdrawReq.builder()
                .userId(event.userId())
                .build());
    }
}
