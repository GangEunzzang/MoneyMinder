package com.moneyminder.domain.sharing.share.adapter.in.web;

import com.moneyminder.domain.sharing.share.application.port.in.AssetShareQuery;
import com.moneyminder.domain.sharing.share.application.port.in.AssetShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AssetShareServiceAssetReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AssetShareServiceGroupReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AssetShareStateRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.MyAssetShareRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RestController;

@RequiredArgsConstructor
@RestController
public class AssetShareController {

    private final AssetShareUseCase assetShareUseCase;
    private final AssetShareQuery assetShareQuery;

    @PutMapping("/api/v1/assets/{assetId}/shares/{groupId}")
    public DataResponse<AssetShareStateRes> share(@CurrentUserId Long userId, @PathVariable Long assetId,
            @PathVariable Long groupId) {
        return DataResponse.of(assetShareUseCase.share(groupRequest(assetId, userId, groupId)));
    }

    @DeleteMapping("/api/v1/assets/{assetId}/shares/{groupId}")
    public DataResponse<Void> unshare(@CurrentUserId Long userId, @PathVariable Long assetId,
            @PathVariable Long groupId) {
        assetShareUseCase.unshare(groupRequest(assetId, userId, groupId));

        return DataResponse.empty();
    }

    @GetMapping("/api/v1/assets/{assetId}/shares")
    public DataResponse<List<AssetShareStateRes>> getShares(@CurrentUserId Long userId,
            @PathVariable Long assetId) {
        return DataResponse.of(assetShareQuery.getShares(AssetShareServiceAssetReq.builder()
                .assetId(assetId)
                .userId(userId)
                .build()));
    }

    @GetMapping("/api/v1/asset-shares")
    public DataResponse<List<MyAssetShareRes>> getMine(@CurrentUserId Long userId) {
        return DataResponse.of(assetShareQuery.getMyShares(userId));
    }

    private AssetShareServiceGroupReq groupRequest(Long assetId, Long userId, Long groupId) {
        return AssetShareServiceGroupReq.builder()
                .assetId(assetId)
                .userId(userId)
                .groupId(groupId)
                .build();
    }
}
