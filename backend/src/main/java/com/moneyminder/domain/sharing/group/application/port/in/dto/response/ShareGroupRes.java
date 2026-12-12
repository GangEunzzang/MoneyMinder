package com.moneyminder.domain.sharing.group.application.port.in.dto.response;

import com.moneyminder.domain.sharing.group.application.port.out.MyShareGroupRow;
import com.moneyminder.domain.sharing.group.domain.type.ShareGroupRole;
import lombok.Builder;

@Builder
public record ShareGroupRes(
        Long groupId,
        String name,
        int memberCount,
        ShareGroupRole myRole
) {

    public static ShareGroupRes from(MyShareGroupRow row) {
        return ShareGroupRes.builder()
                .groupId(row.groupId())
                .name(row.name())
                .memberCount(Math.toIntExact(row.memberCount()))
                .myRole(row.myRole())
                .build();
    }
}
