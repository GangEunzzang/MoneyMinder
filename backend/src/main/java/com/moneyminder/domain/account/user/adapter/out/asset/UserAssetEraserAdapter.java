package com.moneyminder.domain.account.user.adapter.out.asset;

import com.moneyminder.domain.account.user.application.port.out.OwnedDataEraser;
import com.moneyminder.domain.ledger.asset.application.port.in.AssetUseCase;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserAssetEraserAdapter implements OwnedDataEraser {

    private final AssetUseCase assetUseCase;

    @Override
    public void eraseAllOf(Long userId) {
        assetUseCase.deleteAllByUser(userId);
    }
}
