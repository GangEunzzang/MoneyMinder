package com.moneyminder.domain.sharing.group.application.service;

import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupQuery;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceKickReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceLeaveReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceReadReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceWithdrawReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupMemberIdsRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupMemberRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupSummaryRes;
import com.moneyminder.domain.sharing.group.application.port.out.MemberNicknameReader;
import com.moneyminder.domain.sharing.group.application.port.out.ShareGroupRepository;
import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Service
public class ShareGroupService implements ShareGroupUseCase, ShareGroupQuery {

    private final ShareGroupRepository groupRepository;
    private final MemberNicknameReader nicknameReader;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;

    @Override
    @Transactional
    public ShareGroupSummaryRes create(ShareGroupServiceCreateReq request) {
        ShareGroup group = groupRepository.save(request.toDomain(LocalDateTime.now(clock)));

        return summaryOf(group, group.requireMember(request.userId()));
    }

    @Override
    @Transactional(readOnly = true)
    public List<ShareGroupRes> getMyGroups(Long userId) {
        return groupRepository.findMyGroups(userId).stream()
                .map(ShareGroupRes::from)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public ShareGroupSummaryRes getSummary(ShareGroupServiceReadReq request) {
        ShareGroup group = groupRepository.get(request.groupId());
        ShareGroupMember me = group.requireMember(request.userId());

        return summaryOf(group, me);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ShareGroupMemberRes> getMembers(ShareGroupServiceReadReq request) {
        ShareGroup group = groupRepository.get(request.groupId());
        group.requireMember(request.userId());

        return ShareGroupMemberRes.listOf(group, nicknameReader.findNicknames(group.memberUserIds()));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<ShareGroupSummaryRes> findSummary(ShareGroupServiceReadReq request) {
        return groupRepository.find(request.groupId())
                .flatMap(group -> group.findMember(request.userId()).map(me -> summaryOf(group, me)));
    }

    @Override
    @Transactional(readOnly = true)
    public boolean isMember(ShareGroupServiceReadReq request) {
        return groupRepository.find(request.groupId())
                .flatMap(group -> group.findMember(request.userId()))
                .isPresent();
    }

    @Override
    @Transactional(readOnly = true)
    public void requireAdmin(ShareGroupServiceReadReq request) {
        groupRepository.get(request.groupId()).requireAdmin(request.userId());
    }

    @Override
    @Transactional(readOnly = true)
    public List<ShareGroupMemberIdsRes> getMyGroupMemberIds(Long userId) {
        return groupRepository.findMemberIdsOfGroupsOf(userId).entrySet().stream()
                .map(ShareGroupMemberIdsRes::from)
                .toList();
    }

    @Override
    @Transactional
    public void leave(ShareGroupServiceLeaveReq request) {
        ShareGroup group = groupRepository.getForUpdate(request.groupId());

        group.leave(request.userId());

        saveAndPublish(group);
    }

    @Override
    @Transactional
    public void kick(ShareGroupServiceKickReq request) {
        ShareGroup group = groupRepository.getForUpdate(request.groupId());

        group.kick(request.adminId(), request.targetUserId());

        saveAndPublish(group);
    }

    // 그룹 잠금은 식별자 오름차순으로 잡는다. 두 탈퇴가 같은 그룹들을 거꾸로 잠그면 교착된다
    @Override
    @Transactional
    public void withdraw(ShareGroupServiceWithdrawReq request) {
        for (Long groupId : groupRepository.findGroupIdsOf(request.userId())) {
            ShareGroup group = groupRepository.getForUpdate(groupId);
            group.withdraw(request.userId());
            groupRepository.save(group);
        }
    }

    private void saveAndPublish(ShareGroup group) {
        groupRepository.save(group);
        group.pullEvents().forEach(eventPublisher::publishEvent);
    }

    private ShareGroupSummaryRes summaryOf(ShareGroup group, ShareGroupMember me) {
        return ShareGroupSummaryRes.of(group, me, nicknameReader.findNicknames(group.memberUserIds()));
    }
}
