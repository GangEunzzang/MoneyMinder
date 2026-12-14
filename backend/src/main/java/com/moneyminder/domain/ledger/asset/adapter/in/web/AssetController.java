package com.moneyminder.domain.ledger.asset.adapter.in.web;

import com.moneyminder.domain.ledger.asset.adapter.in.web.dto.AssetReq;
import com.moneyminder.domain.ledger.asset.application.port.in.AssetQuery;
import com.moneyminder.domain.ledger.asset.application.port.in.AssetUseCase;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.request.AssetServiceOwnerReq;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.response.AssetRes;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.response.MyAssetsRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RequiredArgsConstructor
@RequestMapping("/api/v1/assets")
@RestController
public class AssetController {

    private final AssetUseCase assetUseCase;
    private final AssetQuery assetQuery;

    @PostMapping
    public DataResponse<AssetRes> create(@CurrentUserId Long userId, @Valid @RequestBody AssetReq request) {
        return DataResponse.of(assetUseCase.create(request.toCreate(userId)));
    }

    @GetMapping
    public DataResponse<MyAssetsRes> getMine(@CurrentUserId Long userId) {
        return DataResponse.of(assetQuery.getMine(userId));
    }

    @GetMapping("/{assetId}")
    public DataResponse<AssetRes> getById(@CurrentUserId Long userId, @PathVariable Long assetId) {
        return DataResponse.of(assetQuery.getById(ownerRequest(assetId, userId)));
    }

    @PutMapping("/{assetId}")
    public DataResponse<AssetRes> update(@CurrentUserId Long userId, @PathVariable Long assetId,
            @Valid @RequestBody AssetReq request) {
        return DataResponse.of(assetUseCase.update(request.toUpdate(assetId, userId)));
    }

    @DeleteMapping("/{assetId}")
    public DataResponse<Void> delete(@CurrentUserId Long userId, @PathVariable Long assetId) {
        assetUseCase.delete(ownerRequest(assetId, userId));

        return DataResponse.empty();
    }

    private AssetServiceOwnerReq ownerRequest(Long assetId, Long userId) {
        return AssetServiceOwnerReq.builder()
                .assetId(assetId)
                .userId(userId)
                .build();
    }
}
