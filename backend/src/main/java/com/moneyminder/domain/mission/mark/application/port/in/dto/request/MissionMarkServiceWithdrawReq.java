package com.moneyminder.domain.mission.mark.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record MissionMarkServiceWithdrawReq(
        Long userId
) {
}
