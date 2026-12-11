package com.moneyminder.domain.sharing.group.adapter.out.persistence.repository;

import com.moneyminder.domain.sharing.group.adapter.out.persistence.entity.ShareGroupEntity;
import com.moneyminder.domain.sharing.group.application.port.out.ShareGroupRepository;
import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class ShareGroupRepositoryImpl implements ShareGroupRepository {

    private final ShareGroupJpaRepository jpaRepository;

    @Override
    public ShareGroup save(ShareGroup group) {
        return jpaRepository.save(ShareGroupEntity.from(group)).toDomain();
    }

    @Override
    public ShareGroup getById(Long id) {
        return findById(id)
                .orElseThrow(() -> new BaseException(ResultCode.SHARE_GROUP_NOT_FOUND));
    }

    @Override
    public Optional<ShareGroup> findById(Long id) {
        return jpaRepository.findById(id).map(ShareGroupEntity::toDomain);
    }

    @Override
    public Optional<ShareGroup> findByIdForUpdate(Long id) {
        return jpaRepository.findByIdForUpdate(id).map(ShareGroupEntity::toDomain);
    }

    @Override
    public ShareGroup getByIdForUpdate(Long id) {
        return findByIdForUpdate(id)
                .orElseThrow(() -> new BaseException(ResultCode.SHARE_GROUP_NOT_FOUND));
    }

    @Override
    public List<ShareGroup> findAllById(Collection<Long> ids) {
        return jpaRepository.findAllById(ids).stream()
                .map(ShareGroupEntity::toDomain)
                .toList();
    }

    @Override
    public void delete(ShareGroup group) {
        jpaRepository.deleteById(group.getId());
    }
}
