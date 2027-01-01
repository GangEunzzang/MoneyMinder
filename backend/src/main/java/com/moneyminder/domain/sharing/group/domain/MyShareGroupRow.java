package com.moneyminder.domain.sharing.group.domain;

import com.moneyminder.domain.sharing.group.domain.type.ShareGroupRole;

public record MyShareGroupRow(
        Long groupId,
        String name,
        long memberCount,
        ShareGroupRole myRole
) {

}
