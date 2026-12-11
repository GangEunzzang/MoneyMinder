package com.moneyminder.domain.sharing.group.adapter.out.persistence.repository;

import com.moneyminder.domain.sharing.group.adapter.out.persistence.entity.ShareGroupMemberEntity;
import com.moneyminder.domain.sharing.group.application.port.out.ShareGroupMemberRepository;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMembers;
import java.util.Collection;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class ShareGroupMemberRepositoryImpl implements ShareGroupMemberRepository {

    private final ShareGroupMemberJpaRepository jpaRepository;

    @Override
    public ShareGroupMember save(ShareGroupMember member) {
        return jpaRepository.save(ShareGroupMemberEntity.from(member)).toDomain();
    }

    @Override
    public void delete(ShareGroupMember member) {
        jpaRepository.deleteById(member.getId());
    }

    @Override
    public ShareGroupMembers getMembers(Long groupId) {
        return ShareGroupMembers.of(groupId, toDomain(jpaRepository.findByGroupId(groupId)));
    }

    @Override
    public ShareGroupMembers getMembersForUpdate(Long groupId) {
        return ShareGroupMembers.of(groupId, toDomain(jpaRepository.findByGroupIdForUpdate(groupId)));
    }

    @Override
    public List<ShareGroupMember> findByUserId(Long userId) {
        return toDomain(jpaRepository.findByUserId(userId));
    }

    @Override
    public List<ShareGroupMember> findByGroupIds(Collection<Long> groupIds) {
        return toDomain(jpaRepository.findByGroupIdIn(groupIds));
    }

    private List<ShareGroupMember> toDomain(List<ShareGroupMemberEntity> entities) {
        return entities.stream()
                .map(ShareGroupMemberEntity::toDomain)
                .toList();
    }
}
