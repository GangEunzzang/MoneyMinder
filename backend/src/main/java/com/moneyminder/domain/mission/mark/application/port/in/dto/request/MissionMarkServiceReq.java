package com.moneyminder.domain.mission.mark.application.port.in.dto.request;

import com.moneyminder.domain.mission.mark.domain.MissionMark;
import com.moneyminder.domain.mission.mark.domain.type.MarkKind;
import lombok.Builder;

@Builder
public record MissionMarkServiceReq(
        Long userId,
        MarkKind kind,
        String key
) {

    public MissionMark toDomain() {
        return MissionMark.create(userId, kind, key);
    }
}
