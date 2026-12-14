package com.moneyminder.domain.sharing.group.application.port.in.dto.response;

import java.util.List;
import java.util.Map;

public record ShareGroupMemberIdsRes(
        Long groupId,
        List<Long> userIds
) {

    public ShareGroupMemberIdsRes {
        userIds = List.copyOf(userIds);
    }

    public static ShareGroupMemberIdsRes from(Map.Entry<Long, List<Long>> entry) {
        return new ShareGroupMemberIdsRes(entry.getKey(), entry.getValue());
    }
}
