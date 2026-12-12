package com.moneyminder.domain.sharing.group.application.port.out;

import com.moneyminder.domain.sharing.group.domain.type.ShareGroupRole;
import java.time.LocalDateTime;

public record MyShareGroupRow(
        Long groupId,
        String name,
        long memberCount,
        ShareGroupRole myRole,
        LocalDateTime myJoinedAt
) {

}
