package com.moneyminder.domain.sharing.share.adapter.in.event;

import com.moneyminder.domain.ledger.asset.domain.event.AssetEvent;
import com.moneyminder.domain.sharing.share.application.port.in.AssetShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AssetShareServiceDeletedReq;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class AssetShareListener {

    private final AssetShareUseCase assetShareUseCase;

    @ApplicationModuleListener
    public void on(AssetEvent.Deleted event) {
        assetShareUseCase.deleteOf(deletedRequestOf(event));
    }

    private static AssetShareServiceDeletedReq deletedRequestOf(AssetEvent.Deleted event) {
        return AssetShareServiceDeletedReq.builder()
                .assetId(event.assetId())
                .build();
    }
}
