package com.moneyminder.domain.mission.mark.application.port.in.dto.response;

import com.moneyminder.domain.mission.mark.domain.MissionMark;
import com.moneyminder.domain.mission.mark.domain.type.MarkKind;
import lombok.Builder;

@Builder
public record MissionMarkRes(
        MarkKind kind,
        String key
) {

    public static MissionMarkRes from(MissionMark mark) {
        return MissionMarkRes.builder()
                .kind(mark.getKind())
                .key(mark.getKey())
                .build();
    }
}
