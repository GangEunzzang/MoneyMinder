package com.moneyminder.domain.ledger.asset.application.service;

import com.moneyminder.domain.ledger.asset.application.port.in.AssetQuery;
import com.moneyminder.domain.ledger.asset.application.port.in.AssetUseCase;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.request.AssetServiceCreateReq;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.request.AssetServiceOwnerReq;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.request.AssetServiceUpdateReq;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.request.AssetServiceWithdrawReq;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.response.AssetRes;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.response.AssetShareRes;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.response.MyAssetsRes;
import com.moneyminder.domain.ledger.asset.application.port.out.AssetRepository;
import com.moneyminder.domain.ledger.asset.domain.Asset;
import com.moneyminder.domain.ledger.asset.domain.event.AssetEvent;
import java.util.Collection;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Service
public class AssetService implements AssetUseCase, AssetQuery {

    private final AssetRepository assetRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Override
    @Transactional
    public AssetRes create(AssetServiceCreateReq request) {
        return AssetRes.from(assetRepository.save(request.toDomain()));
    }

    @Override
    @Transactional
    public AssetRes update(AssetServiceUpdateReq request) {
        Asset asset = assetRepository.getById(request.assetId());

        asset.validateOwner(request.userId());
        asset.update(request.toChange());

        return AssetRes.from(assetRepository.save(asset));
    }

    @Override
    @Transactional
    public void delete(AssetServiceOwnerReq request) {
        Asset asset = assetRepository.getById(request.assetId());

        asset.validateOwner(request.userId());

        assetRepository.delete(asset);
        eventPublisher.publishEvent(AssetEvent.Deleted.from(asset));
    }

    @Override
    @Transactional
    public void deleteAllByUser(AssetServiceWithdrawReq request) {
        assetRepository.deleteAllByUserId(request.userId());
    }

    @Override
    @Transactional(readOnly = true)
    public MyAssetsRes getMine(Long userId) {
        return MyAssetsRes.from(assetRepository.findByUserId(userId));
    }

    @Override
    @Transactional(readOnly = true)
    public AssetRes getById(AssetServiceOwnerReq request) {
        Asset asset = assetRepository.getById(request.assetId());

        asset.validateOwner(request.userId());

        return AssetRes.from(asset);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AssetShareRes> findByIds(Collection<Long> assetIds) {
        return assetRepository.findByIds(assetIds).stream()
                .map(AssetShareRes::from)
                .toList();
    }
}
