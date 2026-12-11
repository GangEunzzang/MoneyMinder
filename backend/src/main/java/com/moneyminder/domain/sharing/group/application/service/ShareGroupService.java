package com.moneyminder.domain.sharing.group.application.service;

import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupQuery;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceMemberRemoveReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceReadReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupMemberRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupSummaryRes;
import com.moneyminder.domain.sharing.group.application.port.out.MemberNicknameReader;
import com.moneyminder.domain.sharing.group.application.port.out.ShareGroupMemberRepository;
import com.moneyminder.domain.sharing.group.application.port.out.ShareGroupRepository;
import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMembers;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMembers.Departure;
import com.moneyminder.domain.sharing.group.domain.event.ShareGroupEvent;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Service
public class ShareGroupService implements ShareGroupUseCase, ShareGroupQuery {

    private final ShareGroupRepository groupRepository;
    private final ShareGroupMemberRepository memberRepository;
    private final MemberNicknameReader nicknameReader;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;

    @Override
    @Transactional
    public ShareGroupSummaryRes create(ShareGroupServiceCreateReq request) {
        ShareGroup group = groupRepository.save(request.toDomain());
        ShareGroupMember founder = memberRepository.save(ShareGroupMember.founderOf(group, LocalDateTime.now(clock)));

        return summaryOf(group, ShareGroupMembers.of(group.getId(), List.of(founder)), founder);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ShareGroupRes> getMyGroups(Long userId) {
        Map<Long, ShareGroupMember> mine = memberRepository.findByUserId(userId).stream()
                .collect(Collectors.toMap(ShareGroupMember::getGroupId, Function.identity()));

        if (mine.isEmpty()) {
            return List.of();
        }

        Map<Long, Long> memberCounts = memberRepository.findByGroupIds(mine.keySet()).stream()
                .collect(Collectors.groupingBy(ShareGroupMember::getGroupId, Collectors.counting()));

        return groupRepository.findAllById(mine.keySet()).stream()
                .sorted(Comparator.comparing((ShareGroup group) -> mine.get(group.getId()).getJoinedAt())
                        .thenComparing(ShareGroup::getId))
                .map(group -> ShareGroupRes.of(group, memberCounts.get(group.getId()).intValue(),
                        mine.get(group.getId())))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public ShareGroupSummaryRes getSummary(ShareGroupServiceReadReq request) {
        ShareGroupMembers members = memberRepository.getMembers(request.groupId());
        ShareGroupMember me = members.requireMember(request.userId());

        return summaryOf(groupRepository.getById(request.groupId()), members, me);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ShareGroupMemberRes> getMembers(ShareGroupServiceReadReq request) {
        ShareGroupMembers members = memberRepository.getMembers(request.groupId());
        members.requireMember(request.userId());

        Map<Long, String> nicknames = nicknameReader.findNicknames(members.userIds());

        return members.list().stream()
                .map(member -> ShareGroupMemberRes.of(member, nicknames))
                .toList();
    }

    @Override
    @Transactional
    public void removeMember(ShareGroupServiceMemberRemoveReq request) {
        ShareGroup group = groupRepository.getByIdForUpdate(request.groupId());
        ShareGroupMembers members = memberRepository.getMembersForUpdate(group.getId());

        if (request.isLeaving()) {
            members.requireMember(request.requesterId());
        } else {
            members.requireAdmin(request.requesterId());
        }

        Departure departure = members.leave(request.targetUserId());
        apply(group, departure);

        eventPublisher.publishEvent(ShareGroupEvent.MemberLeft.from(departure.leaver()));
    }

    /** 탈퇴는 그 사람의 데이터를 모두 지우는 길이라 멤버마다 이벤트를 내지 않는다. */
    @Override
    @Transactional
    public void leaveAllByUser(Long userId) {
        List<Long> groupIds = memberRepository.findByUserId(userId).stream()
                .map(ShareGroupMember::getGroupId)
                .sorted()
                .toList();

        for (Long groupId : groupIds) {
            ShareGroup group = groupRepository.getByIdForUpdate(groupId);
            ShareGroupMembers members = memberRepository.getMembersForUpdate(groupId);

            apply(group, members.leave(userId));
        }
    }

    private void apply(ShareGroup group, Departure departure) {
        memberRepository.delete(departure.leaver());
        departure.handedOverTo().ifPresent(memberRepository::save);

        if (departure.groupEmptied()) {
            groupRepository.delete(group);
        }
    }

    private ShareGroupSummaryRes summaryOf(ShareGroup group, ShareGroupMembers members, ShareGroupMember me) {
        return ShareGroupSummaryRes.of(group, members, me, nicknameReader.findNicknames(members.userIds()));
    }
}
