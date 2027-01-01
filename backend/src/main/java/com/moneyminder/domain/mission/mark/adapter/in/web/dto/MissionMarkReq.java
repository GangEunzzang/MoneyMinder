package com.moneyminder.domain.mission.mark.adapter.in.web.dto;

import com.moneyminder.domain.mission.mark.application.port.in.dto.request.MissionMarkServiceReq;
import com.moneyminder.domain.mission.mark.domain.type.MarkKind;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Builder;

@Builder
public record MissionMarkReq(

        @NotNull
        MarkKind kind,

        @NotBlank
        @Size(max = 60)
        String key
) {

    public MissionMarkServiceReq toService(Long userId) {
        return MissionMarkServiceReq.builder()
                .userId(userId)
                .kind(kind)
                .key(key)
                .build();
    }
}
