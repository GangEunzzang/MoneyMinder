package com.moneyminder.domain.platform.notification.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record DeviceTokenServiceWithdrawReq(
        Long userId
) {

}
