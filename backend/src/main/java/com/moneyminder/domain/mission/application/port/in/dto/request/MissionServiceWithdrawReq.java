package com.moneyminder.domain.mission.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record MissionServiceWithdrawReq(
        Long userId
) {

}
