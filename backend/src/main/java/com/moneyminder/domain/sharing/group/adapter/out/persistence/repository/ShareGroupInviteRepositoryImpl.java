package com.moneyminder.domain.sharing.group.adapter.out.persistence.repository;

import com.moneyminder.domain.sharing.group.adapter.out.persistence.entity.ShareGroupInviteEntity;
import com.moneyminder.domain.sharing.group.application.port.out.ShareGroupInviteRepository;
import com.moneyminder.domain.sharing.group.domain.InviteToken;
import com.moneyminder.domain.sharing.group.domain.ShareGroupInvite;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class ShareGroupInviteRepositoryImpl implements ShareGroupInviteRepository {

    private final ShareGroupInviteJpaRepository jpaRepository;

    @Override
    public ShareGroupInvite save(ShareGroupInvite invite) {
        return jpaRepository.save(ShareGroupInviteEntity.from(invite)).toDomain();
    }

    @Override
    public ShareGroupInvite getById(Long id) {
        return jpaRepository.findById(id)
                .map(ShareGroupInviteEntity::toDomain)
                .orElseThrow(() -> new BaseException(ResultCode.SHARE_INVITE_NOT_FOUND));
    }

    @Override
    public ShareGroupInvite getByToken(InviteToken token) {
        return jpaRepository.findByTokenHash(token.hash())
                .map(ShareGroupInviteEntity::toDomain)
                .orElseThrow(() -> new BaseException(ResultCode.SHARE_INVITE_NOT_FOUND));
    }

    @Override
    public Long getGroupIdByToken(InviteToken token) {
        return jpaRepository.findGroupIdByTokenHash(token.hash())
                .orElseThrow(() -> new BaseException(ResultCode.SHARE_INVITE_NOT_FOUND));
    }

    @Override
    public void revokeAllOf(Long groupId) {
        jpaRepository.revokeAllByGroupId(groupId);
    }
}
