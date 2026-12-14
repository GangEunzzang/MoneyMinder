package com.moneyminder.domain.sharing.share.application.service;

import com.moneyminder.domain.sharing.share.application.port.in.AssetShareQuery;
import com.moneyminder.domain.sharing.share.application.port.in.AssetShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AssetShareServiceAssetReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AssetShareServiceDeletedReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AssetShareServiceGroupAssetsReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AssetShareServiceGroupReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceMemberLeftReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceMemberReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceWithdrawReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AssetShareStateRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.MyAssetShareRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.SharedAssetRes;
import com.moneyminder.domain.sharing.share.application.port.out.AssetShareRepository;
import com.moneyminder.domain.sharing.share.application.port.out.LedgerAssetReader;
import com.moneyminder.domain.sharing.share.application.port.out.MyGroup;
import com.moneyminder.domain.sharing.share.application.port.out.SharingGroup;
import com.moneyminder.domain.sharing.share.application.port.out.SharingGroupReader;
import com.moneyminder.domain.sharing.share.domain.AssetShare;
import com.moneyminder.domain.sharing.share.domain.ShareableAsset;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Service
public class AssetShareService implements AssetShareUseCase, AssetShareQuery {

    private final AssetShareRepository assetShareRepository;
    private final LedgerAssetReader assetReader;
    private final SharingGroupReader groupReader;

    @Override
    @Transactional
    public AssetShareStateRes share(AssetShareServiceGroupReq request) {
        ShareableAsset asset = assetReader.getOwned(request.assetId(), request.userId());
        SharingGroup group = groupReader.getAsMember(request.groupId(), request.userId());

        if (!assetShareRepository.existsByAssetIdAndGroupId(asset.assetId(), group.groupId())) {
            assetShareRepository.save(AssetShare.of(asset, group.groupId()));
        }

        return AssetShareStateRes.shared(group);
    }

    @Override
    @Transactional
    public void unshare(AssetShareServiceGroupReq request) {
        ShareableAsset asset = assetReader.getOwned(request.assetId(), request.userId());

        assetShareRepository.deleteByAssetIdAndGroupId(asset.assetId(), request.groupId());
    }

    @Override
    @Transactional
    public void deleteOf(AssetShareServiceDeletedReq request) {
        assetShareRepository.deleteByAssetId(request.assetId());
    }

    @Override
    @Transactional
    public void removeMember(ShareServiceMemberLeftReq request) {
        assetShareRepository.deleteByGroupIdAndUserId(request.groupId(), request.userId());
    }

    @Override
    @Transactional
    public void withdraw(ShareServiceWithdrawReq request) {
        assetShareRepository.deleteByUserId(request.userId());
    }

    @Override
    @Transactional(readOnly = true)
    public List<AssetShareStateRes> getShares(AssetShareServiceAssetReq request) {
        ShareableAsset asset = assetReader.getOwned(request.assetId(), request.userId());
        Set<Long> shared = assetShareRepository.findByAssetId(asset.assetId()).stream()
                .map(AssetShare::getGroupId)
                .collect(Collectors.toSet());

        return groupReader.findMyGroups(request.userId()).stream()
                .map(group -> AssetShareStateRes.of(group, shared.contains(group.groupId())))
                .toList();
    }

    // 나간 그룹의 행은 MemberLeft 를 처리하기 전에도 보이지 않게 지금 들어 있는 그룹의 것만 남긴다
    @Override
    @Transactional(readOnly = true)
    public List<MyAssetShareRes> getMyShares(Long userId) {
        Set<Long> myGroupIds = groupReader.findMyGroups(userId).stream()
                .map(MyGroup::groupId)
                .collect(Collectors.toSet());
        Map<Long, List<Long>> groupsByAsset = assetShareRepository.findByUserId(userId).stream()
                .filter(share -> myGroupIds.contains(share.getGroupId()))
                .collect(Collectors.groupingBy(AssetShare::getAssetId, TreeMap::new,
                        Collectors.mapping(AssetShare::getGroupId, Collectors.toList())));

        return groupsByAsset.entrySet().stream()
                .map(entry -> new MyAssetShareRes(entry.getKey(), entry.getValue().stream().sorted().toList()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<SharedAssetRes> getGroupAssets(AssetShareServiceGroupAssetsReq request) {
        List<Long> assetIds = assetShareRepository.findByGroupId(request.groupId()).stream()
                .filter(share -> request.memberIds().contains(share.getUserId()))
                .map(AssetShare::getAssetId)
                .toList();
        if (assetIds.isEmpty()) {
            return List.of();
        }

        return assetReader.findViews(assetIds).stream()
                .map(SharedAssetRes::from)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public int countMemberAssets(ShareServiceMemberReq request) {
        return assetShareRepository.countByGroupIdAndUserId(request.groupId(), request.userId());
    }
}
