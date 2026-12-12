package com.moneyminder.domain.sharing.share.application.port.in.dto.response;

import com.moneyminder.domain.sharing.share.application.port.out.SharingGroup;
import com.moneyminder.domain.sharing.share.domain.RecordShare;
import com.moneyminder.domain.sharing.share.domain.type.RecordShareState;
import com.moneyminder.domain.sharing.share.domain.type.RecordShareVia;
import java.util.Optional;
import lombok.Builder;

@Builder
public record RecordShareRes(
        Long accountId,
        boolean shared,
        Long groupId,
        String groupName,
        RecordShareState state,
        RecordShareVia via
) {

    public static RecordShareRes notShared(Long accountId) {
        return RecordShareRes.builder()
                .accountId(accountId)
                .shared(false)
                .build();
    }

    public static RecordShareRes of(RecordShare share, Optional<SharingGroup> group) {
        return RecordShareRes.builder()
                .accountId(share.getAccountBookId())
                .shared(share.isShared())
                .groupId(share.getGroupId())
                .groupName(group.map(SharingGroup::name).orElse(null))
                .state(share.getState())
                .via(share.getVia())
                .build();
    }
}
