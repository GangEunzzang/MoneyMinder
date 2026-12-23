package com.moneyminder.domain.mission.challenge.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record MissionServiceWithdrawReq(
        Long userId
) {

}
