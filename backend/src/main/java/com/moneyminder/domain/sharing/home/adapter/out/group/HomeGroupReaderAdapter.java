package com.moneyminder.domain.sharing.home.adapter.out.group;

import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupQuery;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceReadReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupSummaryRes;
import com.moneyminder.domain.sharing.home.application.port.out.HomeGroup;
import com.moneyminder.domain.sharing.home.application.port.out.HomeGroupReader;
import com.moneyminder.domain.sharing.home.application.port.out.MyHomeGroup;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class HomeGroupReaderAdapter implements HomeGroupReader {

    private final ShareGroupQuery shareGroupQuery;

    @Override
    public HomeGroup getAsMember(Long groupId, Long userId) {
        ShareGroupSummaryRes summary = shareGroupQuery.getSummary(ShareGroupServiceReadReq.builder()
                .groupId(groupId)
                .userId(userId)
                .build());

        return new HomeGroup(summary.groupId(), summary.name(), String.valueOf(summary.myRole()),
                summary.members().stream()
                        .map(member -> new HomeGroup.Member(member.userId(), member.nickname(),
                                String.valueOf(member.role()), member.guest()))
                        .toList());
    }

    @Override
    public List<MyHomeGroup> findMyGroups(Long userId) {
        return shareGroupQuery.getMyGroups(userId).stream()
                .map(group -> new MyHomeGroup(group.groupId(), group.name(), group.memberCount(),
                        String.valueOf(group.myRole())))
                .toList();
    }
}
