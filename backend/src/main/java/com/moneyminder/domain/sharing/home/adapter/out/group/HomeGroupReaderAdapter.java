package com.moneyminder.domain.sharing.home.adapter.out.group;

import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupQuery;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceReadReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupMemberRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupSummaryRes;
import com.moneyminder.domain.sharing.home.application.port.out.HomeGroupReader;
import com.moneyminder.domain.sharing.home.domain.HomeGroup;
import com.moneyminder.domain.sharing.home.domain.MyHomeGroup;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class HomeGroupReaderAdapter implements HomeGroupReader {

    private final ShareGroupQuery shareGroupQuery;

    @Override
    public HomeGroup getAsMember(Long groupId, Long userId) {
        ShareGroupSummaryRes summary = shareGroupQuery.getSummary(readRequest(groupId, userId));

        return new HomeGroup(summary.groupId(), summary.name(), String.valueOf(summary.myRole()),
                summary.members().stream()
                        .map(member -> new HomeGroup.Member(member.userId(), member.nickname(),
                                String.valueOf(member.role()), member.guest()))
                        .toList());
    }

    @Override
    public void requireAdmin(Long groupId, Long userId) {
        shareGroupQuery.requireAdmin(readRequest(groupId, userId));
    }

    @Override
    public Optional<String> findNextAdminName(Long groupId, Long leaverId) {
        return shareGroupQuery.findNextAdminAfter(readRequest(groupId, leaverId)).map(ShareGroupMemberRes::nickname);
    }

    @Override
    public List<MyHomeGroup> findMyGroups(Long userId) {
        return shareGroupQuery.getMyGroups(userId).stream()
                .map(group -> new MyHomeGroup(group.groupId(), group.name(), group.memberCount(),
                        String.valueOf(group.myRole())))
                .toList();
    }

    private static ShareGroupServiceReadReq readRequest(Long groupId, Long userId) {
        return ShareGroupServiceReadReq.builder()
                .groupId(groupId)
                .userId(userId)
                .build();
    }
}
