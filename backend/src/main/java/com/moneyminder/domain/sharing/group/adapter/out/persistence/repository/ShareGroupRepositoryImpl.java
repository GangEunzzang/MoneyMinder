package com.moneyminder.domain.sharing.group.adapter.out.persistence.repository;

import com.moneyminder.domain.sharing.group.adapter.out.persistence.entity.ShareGroupEntity;
import com.moneyminder.domain.sharing.group.adapter.out.persistence.entity.ShareGroupMemberEntity;
import com.moneyminder.domain.sharing.group.application.port.out.ShareGroupRepository;
import com.moneyminder.domain.sharing.group.domain.MyShareGroupRow;
import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class ShareGroupRepositoryImpl implements ShareGroupRepository {

    private final ShareGroupJpaRepository groupJpaRepository;
    private final ShareGroupMemberJpaRepository memberJpaRepository;

    @Override
    public ShareGroup save(ShareGroup group) {
        ShareGroupEntity groupEntity = group.getId() == null
                ? groupJpaRepository.save(ShareGroupEntity.from(group))
                : groupJpaRepository.findById(group.getId())
                        .orElseThrow(() -> new BaseException(ResultCode.SHARE_GROUP_NOT_FOUND));
        groupEntity.update(group);

        Map<Long, ShareGroupMemberEntity> stored = storedMembers(group.getId()).stream()
                .collect(Collectors.toMap(ShareGroupMemberEntity::getId, Function.identity()));
        List<ShareGroupMemberEntity> current = new ArrayList<>();

        for (ShareGroupMember member : group.getMembers()) {
            if (member.getId() == null) {
                current.add(memberJpaRepository.save(ShareGroupMemberEntity.from(member, groupEntity.getId())));
                continue;
            }

            ShareGroupMemberEntity entity = stored.remove(member.getId());
            entity.changeRole(member.getRole());
            current.add(entity);
        }

        memberJpaRepository.deleteAll(stored.values());

        return groupEntity.toDomain(toDomain(current));
    }

    @Override
    public Optional<ShareGroup> find(Long groupId) {
        return groupJpaRepository.findById(groupId)
                .map(group -> group.toDomain(toDomain(memberJpaRepository.findByGroupId(groupId))));
    }

    @Override
    public Optional<ShareGroup> findForUpdate(Long groupId) {
        return groupJpaRepository.findByIdForUpdate(groupId)
                .map(group -> group.toDomain(toDomain(memberJpaRepository.findByGroupIdForUpdate(groupId))));
    }

    @Override
    public ShareGroup get(Long groupId) {
        return find(groupId).orElseThrow(() -> new BaseException(ResultCode.SHARE_GROUP_NOT_FOUND));
    }

    @Override
    public ShareGroup getForUpdate(Long groupId) {
        return findForUpdate(groupId).orElseThrow(() -> new BaseException(ResultCode.SHARE_GROUP_NOT_FOUND));
    }

    @Override
    public Optional<ShareGroup> findByRequestKey(Long createdBy, String requestKey) {
        return groupJpaRepository.findByCreatedByAndRequestKey(createdBy, requestKey)
                .map(group -> group.toDomain(toDomain(memberJpaRepository.findByGroupId(group.getId()))));
    }

    @Override
    public List<MyShareGroupRow> findMyGroups(Long userId) {
        return memberJpaRepository.findMyGroups(userId);
    }

    @Override
    public List<Long> findGroupIdsOf(Long userId) {
        return memberJpaRepository.findGroupIdsByUserId(userId);
    }

    @Override
    public Map<Long, List<Long>> findMemberIdsOfGroupsOf(Long userId) {
        return memberJpaRepository.findAllInGroupsOf(userId).stream()
                .collect(Collectors.groupingBy(ShareGroupMemberEntity::getGroupId,
                        Collectors.mapping(ShareGroupMemberEntity::getUserId, Collectors.toList())));
    }

    /** 새 그룹의 빈 칸까지 잠그면 동시에 그룹을 만드는 사람끼리 교착된다. */
    private List<ShareGroupMemberEntity> storedMembers(Long groupId) {
        return groupId == null ? List.of() : memberJpaRepository.findByGroupIdForUpdate(groupId);
    }

    private List<ShareGroupMember> toDomain(List<ShareGroupMemberEntity> entities) {
        return entities.stream()
                .map(ShareGroupMemberEntity::toDomain)
                .toList();
    }
}
