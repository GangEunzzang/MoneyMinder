package com.moneyminder.domain.sharing.share.adapter.out.group;

import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupQuery;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceReadReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupMemberIdsRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupMemberRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupSummaryRes;
import com.moneyminder.domain.sharing.share.application.port.out.MyGroup;
import com.moneyminder.domain.sharing.share.application.port.out.SharingGroup;
import com.moneyminder.domain.sharing.share.application.port.out.SharingGroupReader;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class SharingGroupReaderAdapter implements SharingGroupReader {

    private final ShareGroupQuery shareGroupQuery;

    @Override
    public SharingGroup getAsMember(Long groupId, Long userId) {
        return toSharingGroup(shareGroupQuery.getSummary(readRequest(groupId, userId)));
    }

    @Override
    public Optional<SharingGroup> findAsMember(Long groupId, Long userId) {
        return shareGroupQuery.findSummary(readRequest(groupId, userId)).map(this::toSharingGroup);
    }

    @Override
    public boolean isMember(Long groupId, Long userId) {
        return shareGroupQuery.isMember(readRequest(groupId, userId));
    }

    @Override
    public Map<Long, Set<Long>> findMemberIdsOfMyGroups(Long userId) {
        return shareGroupQuery.getMyGroupMemberIds(userId).stream()
                .collect(Collectors.toMap(ShareGroupMemberIdsRes::groupId, group -> Set.copyOf(group.userIds())));
    }

    @Override
    public List<MyGroup> findMyGroups(Long userId) {
        return shareGroupQuery.getMyGroups(userId).stream()
                .map(group -> new MyGroup(group.groupId(), group.name()))
                .toList();
    }

    private ShareGroupServiceReadReq readRequest(Long groupId, Long userId) {
        return ShareGroupServiceReadReq.builder()
                .groupId(groupId)
                .userId(userId)
                .build();
    }

    private SharingGroup toSharingGroup(ShareGroupSummaryRes summary) {
        return new SharingGroup(summary.groupId(), summary.name(), summary.members().stream()
                .collect(Collectors.toMap(ShareGroupMemberRes::userId, ShareGroupMemberRes::nickname)));
    }
}
